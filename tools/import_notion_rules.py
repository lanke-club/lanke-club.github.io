#!/usr/bin/env python3
"""One-off: Notion 赛制文件 dump (dump.py output: '[type] text' lines, 2-space nesting)
-> Markdown page. Medal tables are rendered from _data/seasons/<key>.yml instead of copied,
so the ladder and the rules page share one list.
Usage: import_notion_rules.py dump.txt season_key out.md title permalink"""
import re, sys
src, key, out, title, permalink = sys.argv[1:6]
lines = [l.rstrip('\n') for l in open(src, encoding='utf-8')]
md = [f'---\nlayout: page\ntitle: {title}\npermalink: {permalink}\n---\n',
      '{% assign S = site.data.seasons.' + key + ' %}\n']
CAT = {'预言家类': '预言家', '女巫类': '女巫', '猎人类': '猎人', '守卫类': '守卫', '村民类': '平民',
       '第四神位类': '第四神位', '狼人类': '狼人'}
i = 0
def depth(l): return (len(l) - len(l.lstrip(' '))) // 2
while i < len(lines):
    l = lines[i]; d = depth(l); s = l.strip()
    m = re.match(r'\[(\w+)\] ?(.*)$', s)
    if not m: i += 1; continue
    t, text = m.groups()
    if t == 'toggle':
        h = '#' * min(d + 2, 5)
        md.append(f'\n{h} {text.strip()}\n')
        cat = CAT.get(text.strip())
        if cat and i + 1 < len(lines) and lines[i + 1].strip() == '[table]':
            # skip the copied table; render from data
            j = i + 2
            while j < len(lines) and depth(lines[j]) > d + 1: j += 1
            md.append('\n| 等级 | 名称 | 描述 |\n|---|---|---|\n'
                      '{% for m in S.medals["' + cat + '"] %}| {{ m.tier }} | {{ m.name }} | {{ m.desc }} |\n{% endfor %}\n')
            i = j; continue
    elif t == 'table':
        rows = []; j = i + 1
        while j < len(lines) and depth(lines[j]) > d and not lines[j].strip().startswith('['):
            rows.append([c.strip() for c in lines[j].strip().split(' | ')]); j += 1
        md.append('\n| ' + ' | '.join(rows[0]) + ' |\n|' + '---|' * len(rows[0]) + '\n')
        for r in rows[1:]: md.append('| ' + ' | '.join(r) + ' |\n')
        md.append('\n'); i = j; continue
    elif t == 'bulleted_list_item':
        base = d
        k = i - 1
        while k >= 0 and lines[k].strip().startswith('[bulleted_list_item]'): k -= 1
        # indent relative to the first item of this list
        first = i
        while first > 0 and lines[first - 1].strip().startswith('[bulleted_list_item]'): first -= 1
        rel = d - depth(lines[first])
        if i == first: md.append('\n')
        md.append('  ' * rel + '- ' + text.strip() + '\n')
    elif t == 'paragraph':
        if text.strip():
            for part in re.split(r'\s+(?=注\s?\d+[：:])', text.strip()):
                md.append('\n' + part + '\n')
    i += 1
open(out, 'w', encoding='utf-8').write(''.join(md))
