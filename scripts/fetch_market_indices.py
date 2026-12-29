# -*- coding: utf-8 -*-
"""
Yahoo Finance(非公式のチャートAPI)から主要指数の値を取得し、
サイトの「本日のマーケット」欄で使う data/market_indices.json を書き出すスクリプト。

使い方:
  python scripts/fetch_market_indices.py

出力:
  data/market_indices.json  (S&P500 / Nasdaq100 / Dow Jones / VIX / 10年米国債利回り / USD/JPY)

注意:
  Yahoo Financeは公式に公開されたAPIではなく、サイトが内部的に使っている
  エンドポイントから取得しています。そのため、サイト側の都合で予告なく
  使えなくなる可能性があります。1つでも取得できない指標があった場合は、
  data/market_indices.json を書き換えずに終了します
  (サイトは前回の値と、前回の日付を表示し続けます)。

このスクリプトは git操作(add/commit/push)を一切行いません。
保存と公開は .github/workflows/update-market-data.yml が自動で行います。
"""
import datetime
import json
import pathlib
import urllib.error
import urllib.request

BASE = pathlib.Path(__file__).resolve().parent.parent  # rio_quant_homepage/
OUT_PATH = BASE / "data" / "market_indices.json"

CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range=5d&interval=1d"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
}

# (Yahoo Financeのシンボル, キー, 表示名, 値のフォーマット)
# フォーマット: "index"=カンマ区切り整数寄り, "price"=小数2桁, "percent"=小数2桁+%
TICKERS = [
    ("%5EGSPC", "sp500", "S&P 500", "index"),
    ("%5ENDX", "nasdaq100", "Nasdaq 100", "index"),
    ("%5EDJI", "dow", "Dow Jones", "index"),
    ("%5EVIX", "vix", "VIX", "price"),
    ("%5ETNX", "treasury10y", "10Y Treasury", "percent"),
    ("JPY=X", "usdjpy", "USD/JPY", "price"),
]


def fetch_one(symbol):
    """1銘柄分の現在値と前日比%を取得する。取得失敗時はNone"""
    url = CHART_URL.format(symbol=symbol)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as res:
        data = json.loads(res.read().decode("utf-8"))
    meta = data["chart"]["result"][0]["meta"]
    price = meta.get("regularMarketPrice")
    change_pct = meta.get("regularMarketChangePercent")
    if price is None or change_pct is None:
        return None
    return {"price": float(price), "change_pct": float(change_pct)}


def format_value(price, fmt):
    if fmt == "index":
        return f"{price:,.2f}"
    if fmt == "percent":
        return f"{price:.2f}%"
    return f"{price:,.2f}"


def build_payload():
    indices = []
    failed = []
    for symbol, key, label, fmt in TICKERS:
        try:
            r = fetch_one(symbol)
        except Exception as e:  # noqa: BLE001 - 1銘柄の失敗で全体を止めない
            print(f"{label}の取得に失敗しました(スキップします): {e}")
            r = None
        if r is None:
            failed.append(key)
            continue
        indices.append(
            {
                "key": key,
                "label": label,
                "value": format_value(r["price"], fmt),
                "change_pct": round(r["change_pct"], 2),
            }
        )
    return indices, failed


def main():
    indices, failed = build_payload()

    # 古い値に新しい日付を付けないよう、1つでも欠けたら書き出さない
    if failed:
        print(f"取得できない指標がありました({', '.join(failed)})。既存のファイルは変更しません。")
        raise SystemExit(1)

    payload = {
        "indices": indices,
        "source_name": "Yahoo Finance",
        "generated_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"書き出しました: {OUT_PATH}")
    print(f"  取得件数: {len(indices)}件")


if __name__ == "__main__":
    main()
