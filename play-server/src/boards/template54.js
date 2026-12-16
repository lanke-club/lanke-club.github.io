// 吞星者 - 预女猎夜：1 吞星者，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守夜人
// 行动顺序：吞星者，普狼和吞星者，预言家，女巫，猎人，守夜人
// 「月食」让神当夜不能发动技能，所以吞星者（第二夜起）单独第一轮；守夜人要知道被守望者当夜做了什么，排在最后。
// 第一轮：吞星者；第二轮：狼人、预言家；第三轮：女巫；第四轮：守夜人。
import { wolves, seer, witch, solo, F, M, T, living, others, seatsOf, aim, result, block, seatList, wolfTeam } from './_lib.js';
const NAMES = { sun: '日食', moon: '月食' };
const st = (g) => M(g, 'eclipse', {});
const dev = (g) => seatsOf(g, '吞星者')[0];
const devour = () => (g) => g.night >= 2 && solo({ id: 'devour', role: '吞星者', title: '吞星者请睁眼',
  forms: (g, n) => [...['sun', 'moon'].filter((k) => !F(g, n)[k]).map((k) => ({ id: k, label: `令其进入「${NAMES[k]}」`, ...T(living(g).filter((x) => g.camp[x] !== '狼' && !Object.values(st(g)).includes(x))) })), { id: 'pass', label: '不发动' }],
  act(g, n, form, [t]) {
    if (!NAMES[form]) return result(g, 'devour', n, '你今晚没有发动支配');
    F(g, n)[form] = g.night;
    const r = aim(g, n, t, '吞星者');
    if (r) st(g)[form] = r;
    if (form === 'moon' && r && g.kind[r] === '神') block(g, r, '你处于「月食」状态，今晚不能发动技能');
    result(g, 'devour', n, `你令 ${t} 号进入「${NAMES[form]}」`);
  } });
const watch = () => solo({ id: 'watch', role: '守夜人', title: '守夜人请睁眼',
  text: (g, n) => (F(g, n).watchUsed ? '【追忆】已经用过了' : ''),
  forms: (g, n) => (F(g, n).watchUsed ? [{ id: 'pass', label: '知道了' }] : [{ id: 'watch', label: '守望', ...T(others(g, n)) }, { id: 'pass', label: '不守望' }]),
  act(g, n, form, [t], opts) {
    if (form !== 'watch') return result(g, 'watch', n, '你今晚没有守望');
    F(g, n).watchUsed = g.night;
    const knifed = wolfTeam(g).includes(t) && (g.nd.did.wolves || {})[t];
    const evs = g.nd.events.filter((e) => e.actor === t);
    const lines = evs.map((e) => `对 ${e.orig} 号发动了「${e.skill}」`);
    if (knifed) lines.push(`和狼人一起选择刀 ${g.nd.did.wolves[t]} 号`);
    const lethal = g.nd.kills.filter((k) => k.actor === t || (knifed && k.actor === 0 && k.team));
    g.nd.watch = { n, t, lethal };
    result(g, 'watch', n, `${t} 号今晚：${lines.length ? lines.join('；') : '没有行动'}` + (lethal.length ? '\n他发动了致死技能，你可以令其失效' : ''));
  } });
const cancel = () => solo({ id: 'watchCancel', title: '守夜人：令致死技能失效', who: (g) => (g.nd.watch?.lethal.length ? [g.nd.watch.n] : []),
  forms: () => [{ id: 'void', label: '令其失效' }, { id: 'pass', label: '不令其失效' }],
  act(g, n, form) { if (form !== 'void') return result(g, 'watchCancel', n, '你没有令其失效'); const L = g.nd.watch.lethal; g.nd.kills = g.nd.kills.filter((k) => !L.includes(k)); result(g, 'watchCancel', n, '你令他的致死技能失效了'); } });
export default {
  name: '吞星者 - 预女猎夜',
  deck: { 吞星者: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守夜人: 1 },
  night: (g) => [[devour()(g)], [wolves(), seer()], [witch()], [watch()], [cancel()]].filter((r) => r[0]),
  nightStart(g) { const m = st(g).moon; if (m && g.alive[dev(g)] && g.kind[m] === '神') block(g, m, '你处于「月食」状态，今晚不能发动技能'); },
  onDeath(g, n) { if (g.roles[n] === '吞星者') { for (const k of Object.keys(st(g))) delete st(g)[k]; } },
  dayStart(g) { const s = st(g).sun; if (s && g.alive[dev(g)]) F(g, s).noVoteDay = g.day; },
  notices: (g, when) => (when === 'afterAnnounce' && st(g).sun && g.alive[st(g).sun] && g.alive[dev(g)] ? [`${st(g).sun} 号处于「日食」状态，今天不能投票`] : undefined),
};
export { seatList };
