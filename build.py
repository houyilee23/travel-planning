"""
build.py — 把每個景點的 info.json 內嵌到對應 index.html

執行後,所有景點頁都變成 "self-contained" HTML,雙擊就能開,不需要 http server。

用法:
    python build.py

規則:
- 掃 <country>/spots/<slug>/info.json
- 對應的 index.html 內若已有 <script id="spot-info-inline">…</script>,整段替換
- 否則在 <script src="…/common.js"></script> 之後插入

Agent 提醒:每次改完 info.json,請執行本腳本。
"""

import json
import re
from pathlib import Path
import sys

# Windows CP950 console 對 emoji 會炸,強制 stdout 使用 UTF-8
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

ROOT = Path(__file__).parent
COUNTRIES = [d for d in ROOT.iterdir() if d.is_dir() and (d / "spots").exists()]

INLINE_TAG_START = '<script id="spot-info-inline">'
INLINE_TAG_END = '</script>'
INLINE_PATTERN = re.compile(
    r'<script id="spot-info-inline">.*?</script>\s*',
    re.DOTALL
)

# 找 common.js 引用行,以便將 inline 插到它後面(還沒有 inline 時)
COMMON_JS_PATTERN = re.compile(
    r'(<script src="[^"]*assets/js/common\.js"[^>]*></script>)'
)

def process_spot(spot_dir: Path):
    info_path = spot_dir / "info.json"
    html_path = spot_dir / "index.html"
    if not info_path.exists() or not html_path.exists():
        return None, "跳過(缺 info.json 或 index.html)"

    info_text = info_path.read_text(encoding="utf-8")
    # 驗證是合法 JSON
    try:
        info = json.loads(info_text)
    except json.JSONDecodeError as e:
        return None, f"JSON 語法錯誤:{e}"

    # 縮排轉 2 格,節省一點空間但仍可讀
    info_json_str = json.dumps(info, ensure_ascii=False, indent=2)
    inline_block = f'{INLINE_TAG_START}\nwindow.SPOT_INFO = {info_json_str};\n{INLINE_TAG_END}\n    '

    html = html_path.read_text(encoding="utf-8")

    if INLINE_PATTERN.search(html):
        # 用 lambda 避免 re 對 replacement 內的 \n / \g 等做 escape 解釋
        # (bug 曾把 JSON 字串內的 \\n 誤轉為 raw newline,炸掉 SPOT_INFO)
        new_html, n = INLINE_PATTERN.subn(lambda _m: inline_block, html, count=1)
        action = "更新 inline"
    else:
        match = COMMON_JS_PATTERN.search(html)
        if not match:
            return None, "找不到 common.js 引用位置,無法插入 inline 資料"
        insertion = match.group(1) + "\n    " + inline_block
        new_html = html.replace(match.group(1), insertion, 1)
        action = "新增 inline"

    if new_html != html:
        html_path.write_text(new_html, encoding="utf-8")
    return action, f"{spot_dir.relative_to(ROOT)}"

def main():
    print(f"專案根:{ROOT}")
    if not COUNTRIES:
        print("找不到任何 <country>/spots/ 目錄")
        return

    total = 0
    for country in COUNTRIES:
        spots_dir = country / "spots"
        for spot_dir in sorted(spots_dir.iterdir()):
            if not spot_dir.is_dir():
                continue
            action, msg = process_spot(spot_dir)
            status = "[OK]" if action else "[--]"
            print(f"  {status} [{action or 'skip'}] {msg}")
            if action:
                total += 1
    print(f"\n完成:處理了 {total} 個景點")
    print("現在雙擊各景點的 index.html 都能直接開了(不需要 server)。")

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"\n[X] 發生錯誤:{e}")
        sys.exit(1)
