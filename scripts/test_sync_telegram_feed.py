import unittest

from sync_telegram_feed import parse_feed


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


if __name__ == '__main__':
    unittest.main()
