// 异形：4 普狼；1 异形（第三方）；3 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和异形，异形，守卫，预言家，女巫，猎人
// 异形和狼人一起睁眼，所有睁眼的人必须统一刀口。偶数夜异形单独【嗜血】（女巫不知道），与女巫互不影响。
// 第一轮：狼人和异形、守卫、预言家；第二轮：异形（偶数夜）、女巫。
import { wolves, seer, witch, guard, solo, F, T, living, seatsOf, kill, aim, result, count } from './_lib.js';
const alien = (g) => seatsOf(g, '异形')[0];
const thirst = () => solo({ id: 'thirst', title: '异形请睁眼', who: (g) => (g.night % 2 === 0 ? [alien(g)].filter((x) => x && g.alive[x]) : []),
  forms: (g) => [{ id: 'kill', label: '嗜血（刀杀）', danger: true, ...T(living(g)) }, { id: 'pass', label: '不刀' }],
  act(g, n, form, [t]) { if (form !== 'kill') return result(g, 'thirst', n, '你今晚没有嗜血'); kill(g, aim(g, n, t, '嗜血'), 'knife', '嗜血'); result(g, 'thirst', n, `你刀了 ${t} 号`); } });
export default {
  name: '异形',
  deck: { 普通狼人: 4, 异形: 1, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [thirst(), witch()]],
  setup(g) { const a = alien(g); Object.assign(F(g, a), { meet: 'meet', extraLife: 1 }); },
  seerSays: (g, t) => (g.roles[t] === '异形' ? '狼人' : undefined),
  win(g) {
    const a = g.alive[alien(g)], al = living(g);
    if (a && al.length === 1) return '第三方阵营';
    if (!a && !count(g, (x) => g.kind[x] === '狼')) return '好人阵营';
    if (!a && (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民'))) return '狼人阵营';
    if (!al.length) return '和局';
    return null;
  },
};
