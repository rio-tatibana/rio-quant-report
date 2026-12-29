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

# 過去に米国株（S&P500）が最高値から10%以上下がった主な場面。
# (名前, 株価が最高値だった日, 株価が底を打った日, 下落率)
# 株価の日付と下落率の出典: https://historyofmarket.com/sp500/corrections/
SHOCKS = [
    ("ITバブル崩壊", "2000-03-24", "2002-10-09", -49),
    ("リーマン・ショック", "2007-10-09", "2009-03-09", -57),
    ("チャイナ・ショックと原油安", "2015-05-21", "2016-02-11", -14),
    ("2018年初めの急落", "2018-01-26", "2018-02-08", -10),
    ("2018年末の急落", "2018-09-20", "2018-12-24", -20),
    ("コロナ・ショック", "2020-02-19", "2020-03-23", -34),
    ("物価高と利上げ", "2022-01-03", "2022-10-12", -25),
    ("トランプ関税", "2025-02-19", "2025-04-08", -19),
    ("2026年秋の下落", "2026-10-06", "2026-12-15", -12),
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


def build_shocks(rows):
    """各場面の、下落中の最高値と、株価が底を打った日の値を取り出す"""
    out = []
    for name, start, bottom, fall in SHOCKS:
        a, b = datetime.date.fromisoformat(start), datetime.date.fromisoformat(bottom)
        span = [r for r in rows if a <= r["date"] <= b]
        at_bottom = value_on_or_before(rows, b)
        if not span or not at_bottom or rows[-1]["date"] < b:
            continue
        top = max(span, key=lambda r: r["total"])
        out.append({
            "name": name, "fall_pct": fall, "bottom_date": bottom,
            "bottom_value": round(at_bottom["total"], 2),
            "max_date": top["date"].isoformat(), "max_value": round(top["total"], 2),
        })
    return out


def share_by_zone(rows):
    """2000年からの全営業日のうち、4つの区分にいた日の割合(%)"""
    edges = [-math.inf, 0, 2, 5, math.inf]  # script.js の STRESS_ZONES と同じ区切り
    return [round(100 * sum(lo <= r["total"] < hi for r in rows) / len(rows))
            for lo, hi in zip(edges, edges[1:])]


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
        "shocks": build_shocks(rows),
        "zone_share_pct": share_by_zone(rows),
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
