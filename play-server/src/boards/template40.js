// 吹笛者：4 普狼；1 吹笛者（第三方，民）；3 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼，守卫，预言家，女巫，猎人，吹笛者
// 吹笛者与女巫互不影响：第一轮狼人、守卫、预言家；第二轮女巫、吹笛者。吹笛者行动后唤醒所有被催眠的玩家（互相看到）。
import { wolves, seer, witch, guard, solo, F, M, T, living, others, aim, result, tell, seatList, count, checkWin } from './_lib.js';
const piper = (g) => g.seats.find((n) => g.roles[n] === '吹笛者');
const hyp = (g) => M(g, 'hyp', []);
const pipe = () => solo({ id: 'piper', role: '吹笛者', title: '吹笛者请睁眼',
  text: (g) => (hyp(g).length ? `已被催眠：${seatList(hyp(g))}` : ''),
  forms: (g, n) => [{ id: 'pipe', label: '催眠一至两名玩家', ...T(others(g, n).filter((x) => !hyp(g).includes(x)), 2, 1) }, { id: 'pass', label: '不催眠' }],
  act(g, n, form, ts) { if (form !== 'pipe') return result(g, 'piper', n, '你今晚没有催眠'); for (const t of ts) { const r = aim(g, n, t, '吹笛者'); if (r && !hyp(g).includes(r)) hyp(g).push(r); } result(g, 'piper', n, `你催眠了 ${seatList(ts)}`); },
  close(g) { const h = hyp(g).filter((x) => g.alive[x]); for (const x of h) tell(g, x, `你处于「催眠」状态。所有被催眠的玩家：${seatList(h)}`); } });
export default {
  name: '吹笛者',
  deck: { 普通狼人: 4, 吹笛者: 1, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [witch(), pipe()]],
  afterDawn(g) { checkWin(g); },
  win(g) {
    const p = piper(g);
    if (g.alive[p] && living(g).every((x) => x === p || hyp(g).includes(x))) return '第三方阵营';
    if (!count(g, (x) => g.kind[x] === '狼')) return '好人阵营';
    if (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民')) return '狼人阵营';
    return null;
  },
};
export { F };
