#!/usr/bin/env python3
"""
下载 ETF 日线行情，供回测页面上传使用。

依赖：
    pip install akshare openpyxl

用法示例：
    python scripts/download_etf_kline.py 510300
    python scripts/download_etf_kline.py 510300 --start 20230101 --end 20260101 --output 510300.xlsx
"""

import argparse
import sys
from pathlib import Path


def fetch_etf_kline(symbol: str, start_date: str, end_date: str):
    """使用 AKShare 获取 ETF 日线数据。"""
    try:
        import akshare as ak
    except ImportError as exc:
        raise ImportError(
            "请先安装 akshare：pip install akshare openpyxl"
        ) from exc

    print(f"正在下载 {symbol} 的日线数据（{start_date} ~ {end_date}）...")
    df = ak.fund_etf_hist_em(
        symbol=symbol,
        period="daily",
        start_date=start_date,
        end_date=end_date,
        adjust="qfq",  # 前复权
    )
    return df


def format_for_backtest(df):
    """调整为回测页面要求的列顺序和命名。"""
    column_map = {
        "日期": "date",
        "开盘": "open",
        "最高": "high",
        "最低": "low",
        "收盘": "close",
        "成交量": "volume",
    }

    # 只保留需要的列
    df = df[list(column_map.keys())].copy()
    df.columns = list(column_map.values())

    # 确保数值类型正确
    numeric_cols = ["open", "high", "low", "close", "volume"]
    for col in numeric_cols:
        df[col] = df[col].astype(float)

    # 按日期升序排列
    df = df.sort_values("date").reset_index(drop=True)
    return df


def main():
    parser = argparse.ArgumentParser(
        description="下载 ETF 日线 K 线数据，用于回测页面上传"
    )
    parser.add_argument("symbol", help="ETF 代码，例如 510300、588000")
    parser.add_argument(
        "--start",
        default="20230101",
        help="开始日期，格式 YYYYMMDD（默认 20230101）",
    )
    parser.add_argument(
        "--end",
        default="20261231",
        help="结束日期，格式 YYYYMMDD（默认 20261231）",
    )
    parser.add_argument(
        "--output",
        help="输出文件路径（默认 scripts/<symbol>_daily.xlsx）",
    )
    parser.add_argument(
        "--format",
        choices=["xlsx", "csv"],
        default="xlsx",
        help="输出格式（默认 xlsx）",
    )

    args = parser.parse_args()

    output_path = Path(args.output or f"scripts/{args.symbol}_daily.{args.format}")
    output_path.parent.mkdir(parents=True, exist_ok=True)

    try:
        raw_df = fetch_etf_kline(args.symbol, args.start, args.end)
    except Exception as exc:
        print(f"下载失败：{exc}", file=sys.stderr)
        sys.exit(1)

    if raw_df.empty:
        print("未获取到任何数据，请检查 ETF 代码和日期范围。", file=sys.stderr)
        sys.exit(1)

    formatted_df = format_for_backtest(raw_df)

    if args.format == "xlsx":
        formatted_df.to_excel(output_path, index=False)
    else:
        formatted_df.to_csv(output_path, index=False)

    print(f"已保存 {len(formatted_df)} 条 K 线到：{output_path.resolve()}")


if __name__ == "__main__":
    main()
