# -*- coding: utf-8 -*-
"""
米財務省 金融調査局（OFR）の「金融ストレス指数」を取得し、
サイト表示用の data/market_stress.json を書き出すスクリプト。

使い方:
  python scripts/fetch_market_stress.py             (公式サイトから取得)
  python scripts/fetch_market_stress.py 手元.csv     (手元のファイルで試す)

指数の見方:
  0 が平均。プラスは平均より不安が強く、マイナスは平均より落ち着いている状態。
  2営業日前までの数字が、米国の営業日ごとに公開される。

利用条件:
  OFRの公式ページに、データは自分のアプリなどで使えること、
  出典を表示してほしいことが書かれている。OFRの紋章やロゴは使わないこと。
  https://www.financialresearch.gov/legal-notices/

取得や確認に失敗したときは、前回の data/market_stress.json をそのまま残す。
このスクリプトは git操作(add/commit/push)を行わない。
"""
import csv
import datetime
import io
import json
import math
import pathlib
import sys
import urllib.request

BASE = pathlib.Path(__file__).resolve().parent.parent
OUT_PATH = BASE / "data" / "market_stress.json"
CSV_URL = "https://www.financialresearch.gov/financial-stress-index/data/fsi.csv"
SOURCE_PAGE = "https://www.financialresearch.gov/financial-stress-index/"

TOTAL = "OFR FSI"
# CSVの列名 -> (日本語の名前, 説明)
CATEGORIES = [
    ("Credit", "社債の不安", "会社の借金の返済に対する心配"),
    ("Equity valuation", "株価の水準", "株の割高・割安から見た不安"),
    ("Funding", "資金調達の厳しさ", "銀行などが資金を集めにくいほど上がる"),
    ("Safe assets", "安全な資産への避難", "国債などへ資金が逃げるほど上がる"),
    ("Volatility", "値動きの荒さ", "株・金利・為替などの揺れの大きさ"),
]


def read_text(argv):
    if len(argv) > 1:
        return pathlib.Path(argv[1]).read_text(encoding="utf-8-sig")
    req = urllib.request.Request(CSV_URL, headers={"User-Agent": "rio-quant-report"})
    with urllib.request.urlopen(req, timeout=60) as res:
        return res.read().decode("utf-8-sig")


def number(text):
    value = float(text)
    if not math.isfinite(value):
        raise ValueError(f"数字ではない値がありました: {text}")
    return value


def parse(text):
    """CSVを日付の古い順の一覧にする。形が想定と違えばエラーにして止める"""
    reader = csv.DictReader(io.StringIO(text))
    needed = ["Date", TOTAL] + [c[0] for c in CATEGORIES]
    missing = [c for c in needed if c not in (reader.fieldnames or [])]
    if missing:
        raise ValueError(f"必要な列がありません: {missing}")
    rows = []
    for r in reader:
        if not r["Date"] or not r[TOTAL]:
            continue
        rows.append({
            "date": datetime.date.fromisoformat(r["Date"]),
            "total": number(r[TOTAL]),
            "parts": {c[0]: number(r[c[0]]) for c in CATEGORIES},
        })
    if len(rows) < 2:
        raise ValueError("データの行数が足りません")
    rows.sort(key=lambda x: x["date"])
    return rows


def value_on_or_before(rows, day):
    """指定日か、その直前の営業日の値。10日以上さかのぼる場合は使わない"""
    for r in reversed(rows):
        if r["date"] <= day:
            return r if (day - r["date"]).days <= 10 else None
    return None


def build(rows):
    last = rows[-1]
    day = last["date"]
    past = [("前の営業日", rows[-2])]
    for label, days in (("1週間前", 7), ("1か月前", 30), ("1年前", 365)):
        r = value_on_or_before(rows, day - datetime.timedelta(days=days))
        if r:
            past.append((label, r))
    return {
        "as_of": day.isoformat(),
        "value": round(last["total"], 2),
        "history": [
            {"label": lb, "date": r["date"].isoformat(), "value": round(r["total"], 2)}
            for lb, r in past
        ],
        "categories": [
            {"key": k, "label": lb, "note": note, "value": round(last["parts"][k], 2)}
            for k, lb, note in CATEGORIES
        ],
        "source_name": "米財務省 金融調査局（OFR）「OFR Financial Stress Index」",
        "source_url": SOURCE_PAGE,
    }


def main():
    try:
        payload = build(parse(read_text(sys.argv)))
        if OUT_PATH.exists():
            old = json.loads(OUT_PATH.read_text(encoding="utf-8"))
            if old.get("as_of", "") > payload["as_of"]:
                raise ValueError("取得したデータが、前回より古い日付でした")
    except Exception as e:  # noqa: BLE001 - どんな失敗でも前回のファイルを守る
        print(f"更新できませんでした。前回のデータを残します: {e}")
        raise SystemExit(1)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"書き出しました: {payload['as_of']} の値 {payload['value']}")


if __name__ == "__main__":
    main()
