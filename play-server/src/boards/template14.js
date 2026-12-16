// 狼美人 - 预女潜禁：1 狼美人，3 普狼；4 村民，1 预言家，1 女巫，1 潜行者，1 禁言长老
// 行动顺序：普狼和狼美人，狼美人，预言家，女巫，潜行者，禁言长老
// 潜行者和禁言长老的技能不影响别人当夜的选择：第一轮狼人、预言家、潜行者、禁言长老；第二轮狼美人、女巫。
import { wolves, seer, witch, solo, pickStep, charmStep, charmDeath, F, M, kill, aim, result, seatsOf } from './_lib.js';
function stalkTarget(g, n) {
  const day = g.votes.filter((v) => v.day === g.day);
  const pk = day.find((v) => v.kind === 'pk');
  const v = pk || day.find((v) => v.kind === 'exile');
  const t = v?.cast[n];
  if (!t || day.some((x) => x.exiled === t) || !g.alive[t]) return 0;
  return t;
}
export const stalker = () => solo({ id: 'stalk', role: '潜行者', title: '潜行者请睁眼',
  text: (g, n) => (F(g, n).stalkUsed ? '【背刺】已经用过了' : stalkTarget(g, n) ? `你昨天投的 ${stalkTarget(g, n)} 号没有被放逐，你可以击杀他` : '今晚没有可以背刺的人'),
  forms: (g, n) => (!F(g, n).stalkUsed && stalkTarget(g, n) ? [{ id: 'kill', label: `击杀 ${stalkTarget(g, n)} 号`, danger: true }, { id: 'pass', label: '不发动' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form) {
    if (form !== 'kill') return result(g, 'stalk', n, '你今晚没有背刺');
    const t = stalkTarget(g, n);
    F(g, n).stalkUsed = g.night;
    kill(g, aim(g, n, t, '潜行者'), 'kill', '潜行者');
    result(g, 'stalk', n, `你击杀了 ${t} 号`);
  } });
export const elder = () => pickStep({ id: 'mute', role: '禁言长老', title: '禁言长老请睁眼', label: '禁言', notTwice: true, notSelf: false, act(g, n, t) { g.nd.mute = aim(g, n, t, '禁言长老'); } });
const muted = (g) => (M(g, 'mute', {}).day === g.day ? M(g, 'mute', {}).t : 0);
export default {
  name: '狼美人 - 预女潜禁',
  deck: { 狼美人: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 潜行者: 1, 禁言长老: 1 },
  night: () => [[wolves(), seer(), stalker(), elder()], [charmStep(), witch()]],
  onDeath: (g, n, opts, follow) => charmDeath(g, n, opts, follow),
  dawn: muteDawn, notices: muteNotice, marks: muteMarks,
};
export function muteDawn(g, deaths) {
    const e = seatsOf(g, '禁言长老')[0];
    g.mem.mute = { day: g.night, t: g.nd.mute && !deaths.some((d) => d.seat === e) ? g.nd.mute : 0 };
}
export function muteNotice(g, when) {
    if (when !== 'campaign' && when !== 'afterAnnounce') return;
    const t = muted(g);
    return [t ? `今天被禁言的是 ${t} 号：发言只能用手势，遗言除外` : '今天没有玩家被禁言'];
}
export function muteMarks(g) { return g.phase === "day" && muted(g) ? { [muted(g)]: "禁言" } : null; }
