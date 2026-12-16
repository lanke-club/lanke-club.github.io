// 邪恶使徒 - 预女护守：1 邪恶使徒，3 普狼；4 村民，1 预言家，1 女巫，1 护教军，1 守卫
// 行动顺序：邪恶使徒，普狼和邪恶使徒，守卫，预言家，女巫，护教军
// 邪恶使徒在见面前单独「献祭」/用【魔水】（第一夜还不知道队友）。护教军的夜间击杀只在「救赎」好人之后的那一夜。
// 第一轮：邪恶使徒；第二轮：狼人、守卫、预言家；第三轮：女巫、护教军。【救赎】在放逐投票后的公开窗口里发动。
import { wolves, seer, witch, guard, solo, F, T, living, others, seatsOf, tell, kill, aim, result, say, die, chose, remember } from './_lib.js';
const apostle = () => solo({ id: 'apostle', role: '邪恶使徒', title: '邪恶使徒请睁眼',
  text: (g, n) => [F(g, n).poisonOK && !F(g, n).poisonUsed ? '你拥有【魔水】（限一次）' : '', F(g, n).sacLost ? '你已经永久失去「献祭」能力' : chose(g, n, 'sac', g.night - 1) ? `昨晚献祭了 ${chose(g, n, 'sac', g.night - 1)} 号，今晚不能再选他` : ''].filter(Boolean).join('\n'),
  forms(g, n) {
    const fs = [];
    if (!F(g, n).sacLost) fs.push({ id: 'sac', label: '献祭', ...T(others(g, n).filter((x) => x !== chose(g, n, 'sac', g.night - 1))) });
    if (F(g, n).poisonOK && !F(g, n).poisonUsed) fs.push({ id: 'poison', label: '魔水（毒杀）', danger: true, ...T(others(g, n)) });
    fs.push({ id: 'pass', label: '不发动' });
    return fs;
  },
  act(g, n, form, [t]) {
    if (form === 'sac') { remember(g, n, 'sac', t); g.mem.sac = { t, night: g.night }; return result(g, 'apostle', n, `你献祭了 ${t} 号`); }
    if (form === 'poison') { F(g, n).poisonUsed = g.night; kill(g, aim(g, n, t, '魔水'), 'poison', '魔水'); return result(g, 'apostle', n, `你毒杀了 ${t} 号`); }
    result(g, 'apostle', n, '你今晚没有发动技能');
  } });
export const templar = () => solo({ id: 'templar', title: '护教军请睁眼', who: (g) => seatsOf(g, '护教军').filter((n) => g.alive[n] && g.mem.redeem?.night === g.night),
  text: (g) => `你可以击杀：${g.mem.redeem.cands.join('、')} 号`,
  forms: (g) => [{ id: 'kill', label: '击杀', danger: true, ...T(g.mem.redeem.cands.filter((x) => g.alive[x])) }, { id: 'pass', label: '不击杀' }],
  act(g, n, form, [t]) { if (form !== 'kill') return result(g, 'templar', n, '你今晚没有击杀'); kill(g, aim(g, n, t, '护教军'), 'kill', '护教军'); result(g, 'templar', n, `你击杀了 ${t} 号`); } });
export default {
  name: '邪恶使徒 - 预女护守',
  deck: { 邪恶使徒: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 护教军: 1, 守卫: 1 },
  night: () => [[apostle()], [wolves(), guard(), seer()], [witch(), templar()]],
  nightStart(g) {
    const s = g.mem.sac;
    if (!s || s.night !== g.night - 1) return;
    g.mem.sac = null;
    const d = g.deaths.find((x) => x.seat === s.t);
    const a = seatsOf(g, '邪恶使徒')[0];
    if (d && d.cause !== 'boom' && a && g.alive[a] && !F(g, a).sacLost) { Object.assign(F(g, a), { sacLost: true, poisonOK: true }); tell(g, a, `被献祭的 ${s.t} 号已死亡，你获得【魔水】，永久失去「献祭」能力`); }
  },
  afterTally: (g, rec) => [rec.kind === 'exile' || rec.kind === 'pk' ? { type: 'window', wid: 'redeem', rec, secs: 10 } : null],
  windows: { get redeem() { return redeemDef; } },
};
export const redeemDef = {
      who: (g, st) => (st.rec.leaders.length === 1 ? seatsOf(g, '护教军').filter((n) => g.alive[n] && !F(g, n).redeemUsed && !F(g, n).lost) : []),
      prompt: (g, n, st) => ({ title: '护教军', text: `${st.rec.leaders[0]} 号即将被放逐`, forms: [{ id: 'redeem', label: '翻牌救赎' }, { id: 'pass', label: '不发动' }] }),
      use(g, n, form, t, st) {
        st.closed = true;
        if (form !== 'redeem') return;
        const x = st.rec.leaders[0];
        F(g, n).redeemUsed = true; g.flipped[n] = g.shown[n];
        st.rec.override = [];
        if (g.camp[x] === '狼') { st.rec.cancel = `${n} 号翻牌是护教军，救赎 ${x} 号：${x} 号不被放逐，护教军死亡`; die(g, n, { cause: '救赎', quiet: true }); return; }
        st.rec.cancel = `${n} 号翻牌是护教军，救赎 ${x} 号：${x} 号不被放逐，平安日`;
        const voters = Object.keys(st.rec.cast).map(Number).filter((v) => st.rec.cast[v] === x);
        const pkMates = st.rec.kind === 'pk' ? st.rec.cands.filter((c) => c !== x) : [];
        g.mem.redeem = { night: g.night + 1, cands: [...new Set([...voters, ...pkMates])].filter((v) => v !== n) };
      },
};
export { living, say };
