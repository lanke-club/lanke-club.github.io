// 狼巫 - 纯女猎守：1 狼巫，3 普狼；4 村民，1 纯白之女，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和狼巫，狼巫，守卫，纯白之女，女巫，猎人
// 狼巫先和狼人见面再单独查验；纯白之女的查验与狼刀互不影响。
// 第一轮：狼人、守卫、纯白之女；第二轮：狼巫、女巫。两人从第二夜起查到对方（纯白之女查到任何狼）都会令其死亡。
import { wolves, witch, guard, pickStep, kill, aim, identity } from './_lib.js';
export default {
  name: '狼巫 - 纯女猎守',
  deck: { 狼巫: 1, 普通狼人: 3, 普通村民: 4, 纯白之女: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), pickStep({ id: 'white', role: '纯白之女', title: '纯白之女请睁眼', label: '查验', must: false,
    act(g, n, t) { const r = aim(g, n, t, '纯白之女'); if (!r) return '没有结果'; if (g.night >= 2 && g.camp[r] === '狼') kill(g, r, 'kill', '神目', { pierce: true }); return `${t} 号是${identity(g, r)}`; } })],
  [pickStep({ id: 'eye', role: '狼巫', title: '狼巫请睁眼', label: '查验',
    act(g, n, t) { const r = aim(g, n, t, '狼巫'); if (!r) return '没有结果'; if (g.night >= 2 && g.roles[r] === '纯白之女') kill(g, r, 'kill', '妖目', { pierce: true }); return `${t} 号是${identity(g, r)}`; } }), witch()]],
};
