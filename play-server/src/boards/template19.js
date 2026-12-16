// 先女猎白：4 普狼；4 村民，1 先知，1 女巫，1 猎人，1 白痴
// 行动顺序：普狼，先知，女巫，猎人，白痴
// 先知的查验与狼刀互不影响：第一轮狼人、先知；第二轮女巫。
import { wolves, witch, solo, T, living, others, aim, result } from './_lib.js';
export default {
  name: '先女猎白',
  deck: { 普通狼人: 4, 普通村民: 4, 先知: 1, 女巫: 1, 猎人: 1, 白痴: 1 },
  night: () => [[wolves(), solo({ id: 'prophet', role: '先知', title: '先知请睁眼',
    forms: (g, n) => [{ id: 'check', label: '查验两人', ...T(g.night === 1 ? others(g, n) : living(g), 2, 2) }],
    act(g, n, form, [a, b]) {
      const x = aim(g, n, a, '先知'), y = aim(g, n, b, '先知');
      result(g, 'prophet', n, `${a} 号和 ${b} 号是${g.camp[x] === g.camp[y] ? '同阵营' : '异阵营'}`);
    } })], [witch()]],
};
