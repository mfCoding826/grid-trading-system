# 数据下载脚本

## 依赖安装

```bash
pip install akshare openpyxl
```

## 下载 ETF 日线 K 线

```bash
# 默认下载 510300（沪深300ETF）从 2023-01-01 到 2026-12-31 的数据
python scripts/download_etf_kline.py 510300

# 指定日期范围
python scripts/download_etf_kline.py 588000 --start 20240101 --end 20261231

# 输出为 CSV
python scripts/download_etf_kline.py 159915 --format csv

# 指定输出路径
python scripts/download_etf_kline.py 510300 --output data/510300.xlsx
```

## 输出文件格式

脚本输出的 Excel/CSV 文件列顺序与回测页面要求一致：

| 列 | 说明 |
|---|---|
| date | 日期 |
| open | 开盘价 |
| high | 最高价 |
| low | 最低价 |
| close | 收盘价 |
| volume | 成交量 |

下载后直接在「回测」页面上传即可。

## 注意事项

- ETF 代码为 6 位数字，例如 `510300`、`588000`、`159915`。
- 默认使用**前复权**数据，更适合长期回测。
- AKShare 数据源来自东方财富，不需要 API Key。
- 如果某只 ETF 上市时间较晚，请把 `--start` 调整到上市日期之后。
