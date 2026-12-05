#!/bin/sh
# 画面なしの Edge でテストページを開き、結果(#summary と失敗の一覧)を表示する。
# 先に 99_apps/medalist-life で python -m http.server 8770 --bind 127.0.0.1 を動かしておく。
PAGE="${1:-tests/web/tests.html}"
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
"$E" --headless=new --disable-gpu --virtual-time-budget="${2:-20000}" --dump-dom "http://127.0.0.1:8770/$PAGE" 2>/dev/null \
  | PYTHONIOENCODING=utf-8 python -c "import sys,re,html;d=sys.stdin.read();m=re.search(r'id=\"summary\">([^<]*)',d);print(m.group(1) if m else '結果なし');[print('  ×',html.unescape(x)) for x in re.findall(r'<li>(.*?)</li>',d)]"
