// 狐女猎白：4 普狼；4 村民，1 狐狸，1 女巫，1 猎人，1 白痴
// 行动顺序：普狼，狐狸，女巫，猎人，白痴
// 狐狸的查验与狼刀互不影响：第一轮狼人、狐狸；第二轮女巫。
import { wolves, witch, pickStep, F, others, neighbours, aim } from './_lib.js';
export default {
  name: '狐女猎白',
  deck: { 普通狼人: 4, 普通村民: 4, 狐狸: 1, 女巫: 1, 猎人: 1, 白痴: 1 },
  night: () => [[wolves(), pickStep({ id: 'fox', role: '狐狸', title: '狐狸请睁眼', label: '查验',
    text: (g, n) => (F(g, n).foxLost ? '你已经永久失去了「查验」能力' : ''),
    cands: (g, n) => (F(g, n).foxLost ? [] : others(g, n)),
    act(g, n, t) {
      const r = aim(g, n, t, '狐狸');
      const wolf = [r, ...neighbours(g, r)].some((x) => g.camp[x] === '狼');
      if (!wolf) F(g, n).foxLost = true;
      return `${t} 号和他左右的存活玩家中${wolf ? '有狼人' : '无狼人（你永久失去查验能力）'}`;
    } })], [witch()]],
};
