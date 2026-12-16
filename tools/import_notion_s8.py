#!/usr/bin/env python3
"""One-off import of 第八届金狼杯 赛况 from a Notion export (fetch_all.py output) into
_data/games/s8/<id>.yml, plus _data/players.yml and _data/seasons/s8.yml.
Usage: import_notion_s8.py allpages.json rules8.txt players.json"""
import json, re, sys, os, collections

PAGES, RULES, PLAYERS = sys.argv[1:4]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---- tiny YAML emitter (keeps files compact and hand-editable) -------------------------
SAFE = re.compile(r'^[\w　-〿一-鿿＀-￯·（）()／/ .-]+$')
def q(s):
    if isinstance(s, bool): return 'true' if s else 'false'
    if isinstance(s, int): return str(s)
    s = str(s)
    if s and SAFE.match(s) and not re.match(r'^[\d.\- ]+$', s) and s.strip() == s \
       and s.lower() not in ('true', 'false', 'yes', 'no', 'null', 'on', 'off'):
        return s
    return json.dumps(s, ensure_ascii=False)
def flow(d):
    if isinstance(d, list): return '[' + ', '.join(q(x) for x in d) + ']'
    return '{' + ', '.join(f'{k}: {flow(v) if isinstance(v,(list,dict)) else q(v)}' for k, v in d.items()) + '}'
def block(text, ind='  '):
    return '|-\n' + '\n'.join((ind + l) if l else '' for l in text.split('\n'))

# ---- medals and season config from the 赛制文件 -------------------------------------------
CMAP = {'预言家类': '预言家', '女巫类': '女巫', '猎人类': '猎人', '守卫类': '守卫', '村民类': '平民',
        '第四神位类': '第四神位', '狼人类': '狼人'}
TIER = {'青铜': 1, '白银': 2, '紫金': 4}
cats = collections.OrderedDict(); cat = None
for l in open(RULES, encoding='utf-8'):
    m = re.search(r'\[toggle\] (\S+类)', l)
    if m: cat = CMAP.get(m.group(1)); cats.setdefault(cat, []) if cat else None
    m = re.match(r'\s*(青铜|白银|紫金) \| (\S+) \| (.*)$', l)
    if m and cat: cats[cat].append((m.group(2), m.group(1), m.group(3).strip()))
MEDAL = {n: (c, t) for c, ms in cats.items() for n, t, _ in ms}
assert len(MEDAL) == 48, len(MEDAL)

THIRD = {'10181', '10182', '05091', '05093', '03141', '03142', '03143', '06201', '06202', '08221'}
WOLFX = {'梦魇', '恶魔', '埃里倪斯', '利维坦', '邪恶使徒', '寂夜导师', '寻香魅影', '石像鬼', '虎', '混沌之魔',
         '六耳猕猴', '恶灵骑士', '血月使徒', '邪恶商人', '狐仙', '假面', '夜之贵族', '帝尊魔皇', '复仇女神',
         '天狗', '大狼一', '小狼一', '大狼二'}
# winners decided by hand (third-party and 变脸师 games); see memory notes / 赛况 narratives
WIN = {'10181': {6, 7, 12}, '05091': {7}, '06201': {9}, '05093': {2, 3, 5, 9}, '03141': {4, 5, 8, 9},
       '03142': {1, 4, 10, 11}, '03143': {2, 5, 7, 12}, '06202': {3, 4, 5, 7, 9, 10},
       '08221': {1, 3, 5, 7, 8, 9, 10, 11}, '10182': {2, 7}}
def faction(r):
    if r.startswith('猎人（狼子）') or '变狼' in r or '换为狼' in r: return 'wolf'
    if '第三方' in r: return 'third'
    if '狼' in r or r in WOLFX: return 'wolf'
    return 'good'

# ---- players -------------------------------------------------------------------------------
pj = json.load(open(PLAYERS, encoding='utf-8'))
CANON_FIX = {'penpen': 'Penpen'}
canon = sorted({CANON_FIX.get(n, n) for n in pj['canonical_names']})
# Only spelling merges confirmed by the user; Zoom nicknames stay private (in ~/lanke-recap).
alias = {'penpen': 'Penpen', '张羽翀': '张宇翀', '旺旺水哥': '水哥'}
norm = lambda n: alias.get(n, n)

# ---- games ---------------------------------------------------------------------------------
pages = [p for p in json.load(open(PAGES, encoding='utf-8')) if not p['title'].startswith('00000')]
out = os.path.join(ROOT, '_data/games/s8'); os.makedirs(out, exist_ok=True)
year, prev_month = 2025, 0
seen = set()
for order, p in enumerate(pages, 1):
    gid = p['title'][:5]; assert gid not in seen; seen.add(gid)
    month, day = int(gid[:2]), int(gid[2:4])
    if month < prev_month: year += 1
    prev_month = month
    text = p['text']
    i = next(j for j, t in enumerate(text) if t.startswith('玩家与票型'))
    head = {}
    for t in text[:i]:
        k, _, v = t.partition('：')
        head['host' if '上帝' in k else {'板子': 'board', '胜方': 'result'}[k]] = v.strip()
    recap = '\n'.join(t.strip('\n') for t in text[i + 1:]).strip('\n')
    recap = re.sub(r'\n{3,}', '\n\n', recap)
    L = {r[0]: r for r in p['table']}
    names = [norm(x.strip()) for x in L['姓名'][1:13]]
    roles = [x.strip() for x in L['身份'][1:13]]
    med = (L.get('勋章') or L.get('功勋') or [''] * 13)[1:13]
    aw = L['奖励'][1:13]
    third = gid in THIRD
    if gid in WIN: winners = WIN[gid]
    else:
        side = 'wolf' if '狼人' in head['result'] else 'good' if '好人' in head['result'] else None
        assert side, (gid, head)
        winners = {k + 1 for k, r in enumerate(roles) if faction(r) == side}
    players = []
    for k in range(12):
        d = collections.OrderedDict(seat=k + 1, name=names[k], role=roles[k], win=(k + 1) in winners)
        a = aw[k]
        if 'MVP' in a: d['award'] = 'MVP'
        elif 'SVP' in a or '鼓励' in a: d['award'] = 'SVP'
        if '警告' in a: d['warning'] = True
        ms = [x for x in med[k].split() if x]
        for x in ms: assert x in MEDAL, (gid, x)
        if ms: d['medals'] = ms
        players.append(d)
    rounds = []
    for r in p['table']:
        if r[0] in ('号码', '姓名', '身份', '勋章', '功勋', '奖励', '积分翻倍', '胜方翻倍', ''): continue
        cast = collections.OrderedDict()
        for k, v in enumerate(r[1:13]):
            v = v.strip()
            if v: cast[k + 1] = int(v) if v.isdigit() else v
        rounds.append((r[0], cast))
    lines = [f'# {p["title"]}', f'id: "{gid}"', f'order: {order}', 'season: 8',
             f'date: {year}-{month:02d}-{day:02d}', f'board: {q(head.get("board",""))}',
             f'host: {q(head.get("host",""))}', f'result: {q(head["result"])}',
             f'third_party: {q(third)}']
    if '*' in p['title']: lines.append('special: true   # 标题带 *')
    lines.append('players:')
    lines += [f'  - {flow(d)}' for d in players]
    lines.append('votes:')
    for lab, cast in rounds:
        lines.append(f'  - label: {q(lab)}')
        lines.append(f'    cast: {flow(cast)}')
    lines.append('recap: ' + block(recap))
    open(os.path.join(out, gid + '.yml'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    for d in players:
        if d['name'] not in canon: canon.append(d['name'])  # every name in 赛况 is a real player
print(len(pages), 'games')

# ---- players.yml ---------------------------------------------------------------------------
L = ['# 玩家名单。names: 统一姓名；aliases: 别名 → 统一姓名（赛况里写别名时自动归并）。', 'names:']
L += [f'  - {q(n)}' for n in sorted(set(canon))]
L.append('aliases:')
L += [f'  {q(k)}: {q(v)}' for k, v in sorted(alias.items())]
open(os.path.join(ROOT, '_data/players.yml'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')

# ---- seasons/s8.yml ------------------------------------------------------------------------
S = ['# 第八届金狼杯赛制（摘自 Notion 赛制文件）。网站据此计算天梯积分。',
     'name: 第八届金狼杯', 'key: s8', 'dates: 2025-06-28 至 2026-10-17',
     'points:', '  normal: {win: 5, mvp: 2, svp: 1, achievement: 8}',
     '  third_party: {win: 10, mvp: 4, svp: 2, achievement: 8, medals: false}',
     '  medal_tiers: {青铜: 1, 白银: 2, 紫金: 4}',
     'levels:   # 天梯称号：积分 ≥ min',
     '  - {name: 优异, min: 21}', '  - {name: 卓越, min: 41}', '  - {name: 超凡, min: 81}',
     '  - {name: 奇迹, min: 141}', '  - {name: 神话, min: 201}',
     'achievements:',
     '  行业的翘楚: 累计获得一个门类功勋的全部勋章（每集齐一套计一次）',
     '  潜心的工匠: 累计获得同一种勋章五次（每第五枚计一次）',
     '  进击的巨人: 连续获得五局不含第三方的正规赛胜利（计一次后重新累计；第三方局不计入也不中断）',
     '  凯旋的勇士: 作为好人一局游戏获得四种勋章，或作为狼人一局游戏获得五种勋章',
     '  权谋的王者: 累计获得三局含有第三方阵营的正规赛胜利（每第三局计一次）',
     'medals:']
for c, ms in cats.items():
    S.append(f'  {c}:')
    for n, t, desc in ms: S.append(f'    - {{name: {n}, tier: {t}, desc: {q(desc)}}}')
open(os.path.join(ROOT, '_data/seasons/s8.yml'), 'w', encoding='utf-8').write('\n'.join(S) + '\n')
