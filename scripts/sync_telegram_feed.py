#!/usr/bin/env python3
"""Read the public BatsCA Telegram preview and write a small, safe news snapshot.

No bot credentials, private chats or Telegram account access are needed.
A failed fetch/parse exits nonzero and leaves the previous snapshot untouched.
"""
import argparse
import base64
from io import BytesIO
from datetime import datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

CHANNEL = 'bats_uz'
SOURCE = f'https://t.me/s/{CHANNEL}'
LIMIT = 3
MAX_HTML_BYTES = 8 * 1024 * 1024
MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_THUMB_BYTES = 48 * 1024
MAX_PIXELS = 20_000_000
DATA_PREFIX = 'data:image/jpeg;base64,'
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
        'meta', 'param', 'source', 'track', 'wbr'}


class Node:
    def __init__(self, tag='', attrs=()):
        self.tag, self.attrs = tag, dict(attrs)
        self.children = []

    def has_class(self, name):
        return name in self.attrs.get('class', '').split()

    def walk(self):
        yield self
        for child in self.children:
            if isinstance(child, Node):
                yield from child.walk()

    def text(self):
        if self.tag in {'script', 'style'}:
            return ''
        if self.tag == 'br':
            return '\n'
        if self.tag == 'img':
            return self.attrs.get('alt', '')
        return ''.join(child.text() if isinstance(child, Node) else child
                       for child in self.children)


class PreviewParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node()
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Node(tag, attrs))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def valid_photo(value):
    try:
        parsed = urlsplit(value)
    except ValueError:
        return ''
    host = parsed.hostname or ''
    allowed = any(host == domain or host.endswith('.' + domain)
                  for domain in ('telesco.pe', 'telegram.org'))
    return value if parsed.scheme == 'https' and allowed and not parsed.username and not parsed.password else ''


def photo_from(nodes):
    for node in nodes:
        if not any(node.has_class(c) for c in (
                'tgme_widget_message_photo_wrap', 'tgme_widget_message_video_thumb')):
            continue
        # Telegram expresses thumbnails as background-image: url('...').
        match = re.search(r"""url\(\s*(['"]?)(.*?)\1\s*\)""",
                          node.attrs.get('style', ''))
        value = valid_photo(match.group(2)) if match else ''
        if value:
            return value
    return ''


def excerpt(text):
    text = re.sub(r'[^\S\n]+', ' ', text)
    text = re.sub(r' *\n *', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text).strip()
    if len(text) > 550:
        prefix = text[:550]
        # Keep very long single tokens from producing an empty excerpt.
        short = prefix.rsplit(' ', 1)[0]
        text = (short if len(short) >= 400 else prefix).rstrip() + '…'
    return text


def parse_feed(html):
    parser = PreviewParser()
    parser.feed(html)
    parser.close()
    posts = {}
    for node in parser.root.walk():
        data_post = node.attrs.get('data-post', '')
        match = re.fullmatch(re.escape(CHANNEL) + r'/([1-9]\d*)', data_post, re.I)
        if not node.has_class('tgme_widget_message') or not match:
            continue
        nodes = list(node.walk())
        if any(n.has_class('tgme_widget_message_error') for n in nodes):
            continue
        date_link = next((n for n in nodes if n.has_class('tgme_widget_message_date')), None)
        dated = list(date_link.walk()) if date_link else nodes
        timestamp = next((n.attrs.get('datetime') for n in dated
                          if n.tag == 'time' and n.attrs.get('datetime')), None)
        try:
            dt = datetime.fromisoformat((timestamp or '').replace('Z', '+00:00'))
            if dt.tzinfo is None:
                continue
        except ValueError:
            continue
        body = next((n for n in nodes if n.has_class('tgme_widget_message_text')), None)
        text = excerpt(body.text()) if body else ''
        photo = photo_from(nodes)
        is_video = any(n.tag == 'video' or n.has_class('tgme_widget_message_video_wrap')
                       or n.has_class('tgme_widget_message_video_thumb') for n in nodes)
        is_photo = any(n.has_class('tgme_widget_message_photo_wrap') for n in nodes)
        has_attachment = any('tgme_widget_message_document' in n.attrs.get('class', '')
                             or 'tgme_widget_message_voice' in n.attrs.get('class', '')
                             or 'tgme_widget_message_audio' in n.attrs.get('class', '')
                             for n in nodes)
        if not (text or photo or is_video or is_photo or has_attachment):
            continue
        post_id = int(match.group(1))
        posts[post_id] = {
            'id': post_id,
            'published_at': dt.isoformat(),
            'text': text,
            'kind': 'video' if is_video else 'photo' if is_photo else 'post',
            'image_url': photo,
        }
    if not posts:
        raise ValueError('No public channel posts found; refusing to overwrite the previous feed.')
    return {'channel': CHANNEL, 'posts': sorted(posts.values(), key=lambda p: p['id'], reverse=True)[:LIMIT]}


def fetch(source=SOURCE):
    request = Request(source, headers={
        'User-Agent': 'BatsCA-News/1.0 (+https://batsca.org)',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'ru,en;q=0.8',
    })
    with urlopen(request, timeout=45) as response:
        if urlsplit(response.url).hostname != 't.me':
            raise ValueError('Unexpected redirect away from Telegram.')
        raw = response.read(MAX_HTML_BYTES + 1)
        if len(raw) > MAX_HTML_BYTES:
            raise ValueError('Telegram preview exceeds the size limit.')
        return raw.decode('utf-8')



class ThumbnailRedirectHandler(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not valid_photo(newurl):
            raise ValueError('Unexpected redirect away from Telegram image CDN.')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download_image(url):
    if not valid_photo(url):
        raise ValueError('Invalid Telegram image URL.')
    request = Request(url, headers={
        'User-Agent': 'Mozilla/5.0 (compatible; BatsCA-News/1.0; +https://batsca.org)',
        'Accept': 'image/webp,image/jpeg,image/png,image/*;q=0.8',
        'Referer': 'https://t.me/',
    })
    with build_opener(ThumbnailRedirectHandler()).open(request, timeout=20) as response:
        if not valid_photo(response.url):
            raise ValueError('Unexpected image URL.')
        raw = response.read(MAX_IMAGE_BYTES + 1)
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValueError('Telegram image exceeds download limit.')
    return raw


def make_thumbnail(raw):
    # Decode, resize, and re-encode instead of embedding untrusted response bytes.
    from PIL import Image, ImageOps
    with Image.open(BytesIO(raw)) as source:
        if source.width * source.height > MAX_PIXELS:
            raise ValueError('Telegram image exceeds pixel limit.')
        image = ImageOps.exif_transpose(source).convert('RGB')
    image.thumbnail((720, 480), Image.Resampling.LANCZOS)
    for max_size in (720, 560, 440, 320, 240):
        image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        for quality in (80, 65, 50, 35):
            output = BytesIO()
            image.save(output, format='JPEG', quality=quality, optimize=True)
            if output.tell() <= MAX_THUMB_BYTES:
                return DATA_PREFIX + base64.b64encode(output.getvalue()).decode('ascii')
    raise ValueError('Could not compress Telegram image into preview limit.')


def cached_thumbnail(value):
    if not isinstance(value, str) or not value.startswith(DATA_PREFIX):
        return ''
    encoded = value[len(DATA_PREFIX):]
    if len(encoded) > 4 * ((MAX_THUMB_BYTES + 2) // 3):
        return ''
    try:
        raw = base64.b64decode(encoded, validate=True)
        if len(raw) <= MAX_THUMB_BYTES and raw.startswith(b'\xff\xd8') and raw.endswith(b'\xff\xd9'):
            return value
    except ValueError:
        pass
    return ''


def previous_thumbnails(path):
    if not path or not path.is_file() or path.stat().st_size > 512 * 1024:
        return {}
    try:
        previous = json.loads(path.read_text(encoding='utf-8'))
        if previous.get('channel') != CHANNEL:
            return {}
        return {(p.get('id'), p.get('kind')): cached_thumbnail(p.get('image_data'))
                for p in previous.get('posts', []) if isinstance(p, dict)}
    except (OSError, UnicodeError, ValueError, AttributeError, TypeError):
        return {}


def cache_thumbnails(data, previous=None):
    previous = previous or {}
    for post in data['posts']:
        if post['kind'] not in {'photo', 'video'}:
            continue
        preview = ''
        url = post['image_url']
        if url:
            try:
                preview = make_thumbnail(download_image(url))
            except Exception as error:
                # A single unavailable image must not prevent publication of the other posts.
                print(f"Post {post['id']}: preview download failed ({type(error).__name__}).")
        if not preview:
            preview = cached_thumbnail(previous.get((post['id'], post['kind'])))
        if not preview:
            # The individual embed may expose a different/current thumbnail URL.
            try:
                parser = PreviewParser()
                parser.feed(fetch(f"https://t.me/{CHANNEL}/{post['id']}?embed=1"))
                parser.close()
                fresh_url = photo_from(parser.root.walk())
                if fresh_url and fresh_url != url:
                    preview = make_thumbnail(download_image(fresh_url))
            except Exception as error:
                print(f"Post {post['id']}: embed preview unavailable ({type(error).__name__}).")
        if preview:
            post['image_data'] = preview
            # Do not store a changing signed URL alongside the durable thumbnail.
            post['image_url'] = ''
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--previous', type=Path, help='Previous snapshot for thumbnail recovery.')
    parser.add_argument('--input-html', type=Path, help='Offline fixture for testing.')
    args = parser.parse_args()
    html = args.input_html.read_text(encoding='utf-8') if args.input_html else fetch()
    data = parse_feed(html)
    if not args.input_html:
        cache_thumbnails(data, previous_thumbnails(args.previous))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    tmp = args.output.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    tmp.replace(args.output)
    print(f'Prepared {len(data["posts"])} posts: ' + ', '.join(str(p['id']) for p in data['posts']))


if __name__ == '__main__':
    main()
