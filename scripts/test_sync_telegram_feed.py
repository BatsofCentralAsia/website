import base64
from io import BytesIO
import unittest
from unittest.mock import patch

from PIL import Image
from sync_telegram_feed import (parse_feed, cache_thumbnails, make_thumbnail,
                                cached_thumbnail, DATA_PREFIX, MAX_THUMB_BYTES)


def post(n, text='', markup='', channel='bats_uz'):
    return f'''<div class="tgme_widget_message text" data-post="{channel}/{n}">
      {markup}<div class="tgme_widget_message_text js-message_text">{text}</div>
      <a class="tgme_widget_message_date" href="https://t.me/{channel}/{n}">
      <time datetime="2026-12-24T18:20:00+00:00">18:20</time></a></div>'''


class FeedTest(unittest.TestCase):
    def test_newest_three_and_safe_excerpt(self):
        html = (post(20, 'Старое') + post(30, 'Привет &amp; <b>мир</b><br>Новости') +
                post(33, 'Видео', '<div class="tgme_widget_message_video_thumb" style="background-image:url(https://cdn4.telesco.pe/file/demo.jpg)"></div>') +
                post(32, '', """<a class="tgme_widget_message_photo_wrap" style="background-image:url('https://cdn4.telesco.pe/file/test.jpg')"></a>""") +
                post(199, 'Wrong channel', channel='not_ours'))
        parsed = parse_feed(html)
        self.assertEqual(parsed['channel'], 'bats_uz')
        self.assertEqual([p['id'] for p in parsed['posts']], [33, 32, 30])
        self.assertEqual(parsed['posts'][0]['kind'], 'video')
        self.assertEqual(parsed['posts'][1]['kind'], 'photo')
        self.assertEqual(parsed['posts'][1]['image_url'], 'https://cdn4.telesco.pe/file/test.jpg')
        self.assertEqual(parsed['posts'][2]['text'], 'Привет & мир\nНовости')

    def test_reject_invalid_thumbnail_and_script(self):
        html = post(31, '<script>bad()</script>Пост',
                    '<a class="tgme_widget_message_photo_wrap" style="background-image:url(https://example.com/x.jpg)"></a>')
        item = parse_feed(html)['posts'][0]
        self.assertEqual(item['image_url'], '')
        self.assertEqual(item['text'], 'Пост')

    def test_reject_empty_or_unrelated_page(self):
        for html in ('<h1>Access denied</h1>', post(1, 'Not ours', channel='foreign'), post(2)):
            with self.assertRaises(ValueError):
                parse_feed(html)

    def test_long_text_is_bounded(self):
        p = parse_feed(post(7, 'a' * 1000))['posts'][0]
        self.assertLessEqual(len(p['text']), 551)
        self.assertTrue(p['text'].endswith('…'))

    def test_thumbnail_is_bounded_jpeg(self):
        raw = BytesIO()
        Image.new('RGB', (1200, 800), (41, 61, 89)).save(raw, format='PNG')
        preview = make_thumbnail(raw.getvalue())
        self.assertEqual(cached_thumbnail(preview), preview)
        jpeg = base64.b64decode(preview[len(DATA_PREFIX):])
        self.assertLessEqual(len(jpeg), MAX_THUMB_BYTES)
        with Image.open(BytesIO(jpeg)) as thumbnail:
            self.assertEqual(thumbnail.format, 'JPEG')
            self.assertLessEqual(thumbnail.width, 720)
            self.assertLessEqual(thumbnail.height, 480)

    def test_thumbnail_cache_and_previous_snapshot_fallback(self):
        data = parse_feed(post(71, 'Photo', '<a class="tgme_widget_message_photo_wrap" style="background-image:url(https://cdn4.telesco.pe/file/test.jpg)"></a>'))
        raw = BytesIO()
        Image.new('RGB', (200, 100)).save(raw, format='JPEG')
        with patch('sync_telegram_feed.download_image', return_value=raw.getvalue()):
            result = cache_thumbnails(data)
        preview = result['posts'][0]['image_data']
        self.assertTrue(cached_thumbnail(preview))
        self.assertEqual(result['posts'][0]['image_url'], '')
        data['posts'][0]['image_url'] = 'https://cdn4.telesco.pe/file/expired.jpg'
        with patch('sync_telegram_feed.download_image', side_effect=OSError('expired')):
            result = cache_thumbnails(data, {(71, 'photo'): preview})
        self.assertEqual(result['posts'][0]['image_data'], preview)

    def test_invalid_cache_rejected(self):
        self.assertEqual(cached_thumbnail('data:image/svg+xml;base64,AA=='), '')
        self.assertEqual(cached_thumbnail(DATA_PREFIX + 'notbase64!'), '')
        self.assertEqual(cached_thumbnail(DATA_PREFIX + 'A' * 66000), '')


if __name__ == '__main__':
    unittest.main()
