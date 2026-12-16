// 鬼蜘蛛 - 预女猎守：1 鬼蜘蛛，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：鬼蜘蛛，鬼蜘蛛和普狼，守卫，预言家，女巫，猎人
// 鬼蜘蛛在见面前单独行动（「笼罩」或毒杀上一夜「触网」的玩家）；「触网」看的是神当夜对谁发动技能，所以神都在它之后。
// 第一轮：鬼蜘蛛；第二轮：狼人、守卫、预言家；第三轮：女巫。
import { wolves, seer, witch, guard, solo, F, M, T, living, kill, aim, result, seatList } from './_lib.js';
const touched = (g) => (g.mem.web && g.mem.web.night === g.night - 1 ? g.mem.web.hit.filter((x) => g.alive[x]) : []);
const spider = () => solo({ id: 'spider', role: '鬼蜘蛛', title: '鬼蜘蛛请睁眼',
  text: (g, n) => [g.mem.web && g.mem.web.night === g.night - 1 ? (touched(g).length ? `昨晚「触网」的玩家：${seatList(touched(g))}` : '昨晚没有玩家「触网」') : '', F(g, n).webUsed ? '【魔网】已经用过了' : ''].filter(Boolean).join('\n'),
  forms(g, n) {
    const fs = [];
    const k = living(g).filter((x) => g.roles[x] === '普通狼人').length;
    if (!F(g, n).webUsed && k) fs.push({ id: 'web', label: `笼罩（至多 ${k} 人）`, ...T(living(g), k, 1) });
    if (touched(g).length) fs.push({ id: 'poison', label: '毒杀触网的玩家', danger: true, ...T(touched(g), touched(g).length, 1) });
    fs.push({ id: 'pass', label: '不发动' });
    return fs;
  },
  act(g, n, form, ts) {
    if (form === 'web') { F(g, n).webUsed = g.night; g.mem.web = { night: g.night, cover: ts, hit: [] }; return result(g, 'spider', n, `你笼罩了 ${seatList(ts)}`); }
    if (form === 'poison') { for (const t of ts) kill(g, aim(g, n, t, '魔网'), 'poison', '魔网'); g.mem.web.hit = []; return result(g, 'spider', n, `你毒杀了 ${seatList(ts)}`); }
    result(g, 'spider', n, '你今晚没有发动技能');
  } });
export default {
  name: '鬼蜘蛛 - 预女猎守',
  deck: { 鬼蜘蛛: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[spider()], [wolves(), guard(), seer()], [witch()]],
  aimed(g, ctx) { const w = g.mem.web; if (w && w.night === g.night && ctx.god && w.cover.includes(ctx.t) && !w.hit.includes(ctx.t)) w.hit.push(ctx.t); },
};
export { M };
