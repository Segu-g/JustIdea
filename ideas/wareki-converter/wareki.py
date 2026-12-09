#!/usr/bin/env python3
"""西暦の日付(YYYY-MM-DD)を和暦に変換する。標準ライブラリのみ。"""
import sys
from datetime import date

# (元号, 開始日(西暦・先発グレゴリオ暦)) 新しい順
ERAS = [
    ("令和", date(2019, 5, 1)),
    ("平成", date(1989, 1, 8)),
    ("昭和", date(1926, 12, 25)),
    ("大正", date(1912, 7, 30)),
    ("明治", date(1868, 10, 23)),
]


def to_wareki(d: date) -> str:
    for name, start in ERAS:
        if d >= start:
            y = d.year - start.year + 1
            ys = "元" if y == 1 else str(y)
            return f"{name}{ys}年{d.month}月{d.day}日"
    raise ValueError("明治元年(1868-10-23)より前は未対応です")


def parse(s: str) -> date:
    s = s.strip().replace("/", "-").replace(".", "-")
    try:
        y, m, d = (int(x) for x in s.split("-"))
        return date(y, m, d)
    except ValueError:
        raise ValueError(f"日付を YYYY-MM-DD で指定してください: {s!r}") from None


def main(argv):
    if len(argv) < 2:
        print("使い方: wareki.py YYYY-MM-DD [...]", file=sys.stderr)
        return 2
    rc = 0
    for a in argv[1:]:
        try:
            print(to_wareki(parse(a)))
        except ValueError as e:
            print(f"エラー: {e}", file=sys.stderr)
            rc = 1
    return rc


if __name__ == "__main__":
    sys.exit(main(sys.argv))
