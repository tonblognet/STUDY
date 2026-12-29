import unittest

import check_site_health as health


class WebsiteHealthTest(unittest.TestCase):
    def test_decodes_spaces_before_classifying_a_parked_domain(self):
        for space in ("&nbsp;", "&#160;", "&#x202f;", "\u00a0", "\n"):
            with self.subTest(space=space):
                raw = f"<title>Срок регистрации домена{space}пример.рф истёк</title>".encode()
                title, visible = health.visible_head(raw)
                self.assertEqual(health.classify(title, visible), ["parked"])
                self.assertIn("домена пример.рф истёк", title)

    def test_identifies_registrars_and_expired_domains(self):
        for title in ("Домен зарегистрирован — ru-tld.ru", "NameBright - Domain Expired"):
            with self.subTest(title=title):
                self.assertEqual(health.classify(title, title), ["parked"])
        self.assertEqual(health.classify("Домен зарегистрирован колледжем", ""), [])
        self.assertEqual(health.classify("Как защитить домен", "домен истёк"), [])

    def test_does_not_flag_college_prevention_pages(self):
        raw = "<title>Медицинский&nbsp;колледж</title><p>Профилактика зависимости от казино</p>".encode()
        title, visible = health.visible_head(raw)
        self.assertEqual(health.classify(title, visible), [])


if __name__ == "__main__":
    unittest.main()
