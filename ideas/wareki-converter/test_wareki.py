import unittest
from datetime import date
from wareki import to_wareki, parse

CASES = {
    (1868, 10, 22): None,
    (1868, 10, 23): "明治元年10月23日",
    (1912, 7, 29): "明治45年7月29日",
    (1912, 7, 30): "大正元年7月30日",
    (1926, 12, 24): "大正15年12月24日",
    (1926, 12, 25): "昭和元年12月25日",
    (1989, 1, 7): "昭和64年1月7日",
    (1989, 1, 8): "平成元年1月8日",
    (2019, 4, 30): "平成31年4月30日",
    (2019, 5, 1): "令和元年5月1日",
    (2024, 2, 29): "令和6年2月29日",
}


class T(unittest.TestCase):
    def test_cases(self):
        for k, v in CASES.items():
            with self.subTest(k):
                if v is None:
                    with self.assertRaises(ValueError):
                        to_wareki(date(*k))
                else:
                    self.assertEqual(to_wareki(date(*k)), v)

    def test_parse(self):
        self.assertEqual(parse("2019/5/1"), date(2019, 5, 1))
        for bad in ("abc", "2023-02-30", "2023-13-01"):
            with self.assertRaises(ValueError):
                parse(bad)


if __name__ == "__main__":
    unittest.main()
