// 巨人 - 预女猎精：1 巨人，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 小精灵
// 行动顺序：巨人，普狼和巨人，预言家，女巫，猎人，小精灵
// 巨人在见面前单独「重击」；小精灵的两个技能顺序由自己决定（同一轮里两个选项），「惊喜」的玩家和小精灵一起睁眼。
// 第一轮：巨人；第二轮：狼人、预言家；第三轮：女巫、小精灵（含惊喜玩家）。
import { wolves, seer, witch, solo, info, pickStep, F, T, living, others, seatsOf, aim, result, seatList, knowsAdd } from './_lib.js';
const abnormal = (g, n) => !!(F(g, n).panic || F(g, n).joy);
const elf = (g) => seatsOf(g, '小精灵')[0];
const knock = () => solo({ id: 'knock', role: '小精灵', title: '小精灵请睁眼',
  text: (g, n) => `你现在${abnormal(g, n) ? '处于异常状态' : '处于正常状态'}` + (F(g, n).knockUsed ? '\n【伶俐】已经用过了' : ''),
  forms: (g, n) => (F(g, n).knockUsed ? [{ id: 'pass', label: '知道了' }] : [{ id: 'knock', label: '伶俐：敲打', ...T(others(g, n)) }, { id: 'pass', label: '不敲打' }]),
  act(g, n, form, [t]) {
    if (form !== 'knock') return result(g, 'knock', n, '你今晚没有敲打');
    F(g, n).knockUsed = g.night;
    const r = aim(g, n, t, '小精灵');
    if (r) { if (g.camp[r] === '狼') F(g, r).panic = true; else F(g, r).joy = true; }
    result(g, 'knock', n, `你敲打了 ${t} 号`);
  } });
const comfort = () => solo({ id: 'comfort', role: '小精灵', title: '小精灵：活力',
  text: (g, n) => (F(g, n).comfortUsed ? '「安慰」已经用过了' : abnormal(g, n) ? '你处于异常状态，不能安慰' : ''),
  forms: (g, n) => (F(g, n).comfortUsed || abnormal(g, n) ? [{ id: 'pass', label: '知道了' }] : [{ id: 'comfort', label: '安慰', ...T(others(g, n)) }, { id: 'pass', label: '不安慰' }]),
  act(g, n, form, [t]) {
    if (form !== 'comfort') return result(g, 'comfort', n, '你今晚没有安慰');
    if (abnormal(g, n)) return '你处于异常状态，不能安慰';
    F(g, n).comfortUsed = g.night;
    const r = aim(g, n, t, '小精灵');
    if (r) { F(g, r).panic = false; F(g, r).joy = false; }
    result(g, 'comfort', n, `你安慰了 ${t} 号`);
  } });
const joyMeet = () => info({ id: 'joy', title: '处于「惊喜」状态的玩家请睁眼', who: (g) => living(g).filter((x) => F(g, x).joy && x !== elf(g) && g.alive[elf(g)]),
  text(g, n) { knowsAdd(g, n, elf(g), '小精灵'); return `你处于「惊喜」状态，小精灵是 ${elf(g)} 号`; } });
const panicked = (g) => living(g).filter((x) => F(g, x).panic);
export default {
  name: '巨人 - 预女猎精',
  deck: { 巨人: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 小精灵: 1 },
  night: () => [[pickStep({ id: 'smash', role: '巨人', title: '巨人请睁眼', label: '重击', once: true, notSelf: false, act(g, n, t) { const r = aim(g, n, t, '巨人'); if (r) F(g, r).panic = true; } })],
    [wolves(), seer()], [witch(), knock(), comfort(), joyMeet()]],
  notices: (g, when) => (when === 'campaign' || when === 'announce' ? [panicked(g).length ? `处于「惊恐」状态的玩家：${seatList(panicked(g))}` : '没有玩家处于「惊恐」状态'] : undefined),
  speechSecs: (g, n, kind, s) => (F(g, n).panic ? Math.min(s, 30) : undefined),
  voteWeight: (g, n, t, st, w) => (F(g, n).panic ? w - 0.5 : undefined),
  marks(g) { const m = {}; for (const x of panicked(g)) m[x] = '惊恐'; return m; },
};
