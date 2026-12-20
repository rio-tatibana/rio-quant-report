# -*- coding: utf-8 -*-
"""
moomoo-screener が生成した weekly_golden_cross_*.csv(週足13週/52週のゴールデンクロス)を読み取り、
rio_quant_homepage で公開するための日付別JSON(data/weekly_golden_cross/)に変換するスクリプト。
(日足版 publish_golden_cross_report.py の週足版)

使い方:
  python scripts/publish_weekly_golden_cross.py
  python scripts/publish_weekly_golden_cross.py --source E:\\rio-work\\moomoo-screener

出力:
  data/weekly_golden_cross/{YYYYMMDD}.json  (その週の銘柄データ)
  data/weekly_golden_cross/index.json       (公開済みの日付一覧、表示する週の選択用)

このスクリプトは git操作(add/commit/push)を一切行いません。
生成物を確認してから、手動でコミット・pushしてください。
"""
import argparse
import csv
import datetime
import json
import pathlib
import re

BASE = pathlib.Path(__file__).resolve().parent.parent  # rio_quant_homepage/
DATA_DIR = BASE / "data" / "weekly_golden_cross"

DATE_RE = re.compile(r"weekly_golden_cross_(\d{8})\.csv$")


def find_latest_csv(source_dir: pathlib.Path):
    """source_dir内の weekly_golden_cross_*.csv のうち、ファイル名の日付が最も新しいものを返す"""
    candidates = []
    for p in source_dir.glob("weekly_golden_cross_*.csv"):
        m = DATE_RE.search(p.name)
        if m:
            candidates.append((m.group(1), p))
    if not candidates:
        raise SystemExit(f"エラー: {source_dir} に weekly_golden_cross_*.csv が見つかりません。")
    candidates.sort(key=lambda t: t[0], reverse=True)
    return candidates[0]  # (date_str, path)


def load_meta(csv_path: pathlib.Path):
    """CSVと同じ場所にあるメタ情報ファイル(*.meta.json)を読む。無ければ空の辞書"""
    meta_path = csv_path.with_name(csv_path.stem + ".meta.json")
    if meta_path.exists():
        try:
            return json.loads(meta_path.read_text(encoding="utf-8"))
        except ValueError:
            pass
    return {}


def to_bool(s):
    return str(s).strip().lower() == "true"


def build_rows(csv_path: pathlib.Path):
    rows = []
    with open(csv_path, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if "sector" not in r or "industry" not in r:
                raise SystemExit("エラー: CSVにsector/industry列がありません。新しいスクリーナーで作り直してください。")
            ma13 = float(r["ma13w"])
            ma52 = float(r["ma52w"])
            rows.append(
                {
                    "code": r["code"],
                    "name": r["name"],
                    "sector": r["sector"],
                    "industry": r["industry"],
                    "market_val_usd": float(r["market_val_usd"]),
                    "last_price": float(r["last_price"]),
                    "ma13w": ma13,
                    "ma52w": ma52,
                    # 13週線が52週線をどれだけ上回っているか(%)
                    "gap_pct": round((ma13 / ma52 - 1) * 100, 2) if ma52 else None,
                    "crossed_within_4w": to_bool(r["crossed_within_4w"]),
                    "cross_week": r["cross_week"],
                }
            )
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--source",
        default=r"E:\rio-work\moomoo-screener",
        help="moomoo-screenerの出力フォルダ(weekly_golden_cross_*.csvがある場所)",
    )
    args = parser.parse_args()
    source_dir = pathlib.Path(args.source)

    date_str, csv_path = find_latest_csv(source_dir)
    print(f"使用するCSV: {csv_path}")

    rows = build_rows(csv_path)
    meta = load_meta(csv_path)

    gc_count = len(rows)
    fresh_count = sum(1 for r in rows if r["crossed_within_4w"])
    sectors = sorted({r["sector"] for r in rows})

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    summary = {
        "date": date_str,
        "data_week": meta.get("data_week", ""),  # 判定に使った最後の週足(金曜日付)
        "total_candidates": meta.get("total_candidates"),
        "market_cap_min_usd": meta.get("market_cap_min_usd"),
        "gc_count": gc_count,
        "fresh_count": fresh_count,
    }
    payload = dict(summary)
    payload.update(
        {
            "generated_at": datetime.datetime.now().isoformat(timespec="seconds"),
            "short_n": meta.get("short_n", 13),
            "long_n": meta.get("long_n", 52),
            "cross_within_weeks": meta.get("cross_within_weeks", 4),
            "sectors": sectors,
            "rows": rows,
        }
    )
    date_json_path = DATA_DIR / f"{date_str}.json"
    date_json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"生成しました: {date_json_path}")

    index_path = DATA_DIR / "index.json"
    index = json.loads(index_path.read_text(encoding="utf-8")) if index_path.exists() else []
    index = [e for e in index if e["date"] != date_str]
    index.append(summary)
    index.sort(key=lambda e: e["date"], reverse=True)
    index_path.write_text(json.dumps(index, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"更新しました: {index_path}(登録日付数: {len(index)})")
    print(f"該当 {gc_count} 銘柄 / 直近クロス {fresh_count} 銘柄 / セクター {len(sectors)} 種類")

    print("\ngitの操作(add/commit/push)は行っていません。内容を確認してから手動で反映してください。")


if __name__ == "__main__":
    main()
