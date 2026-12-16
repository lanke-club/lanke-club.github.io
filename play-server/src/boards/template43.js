// 预女猎小：4 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 小女孩
// 行动顺序：普狼，预言家，女巫，猎人，小女孩
// 小女孩只是选择偷看谁，结果在夜间结束时告知，不影响任何人：第一轮狼人、预言家、小女孩；第二轮女巫。
import { wolves, seer, witch, solo, F, T, seatsOf, tell, result } from './_lib.js';
const ROLES = { wolf: '狼人', 预言家: '预言家', 女巫: '女巫', 猎人: '猎人' };
const girl = () => solo({ id: 'peek', role: '小女孩', title: '小女孩请睁眼',
  text: (g, n) => ((F(g, n).peeked || []).length ? `已经偷看过：${F(g, n).peeked.map((k) => ROLES[k]).join('、')}` : ''),
  forms: (g, n) => [...Object.keys(ROLES).filter((k) => !(F(g, n).peeked || []).includes(k)).map((k) => ({ id: k, label: `偷看${ROLES[k]}` })), { id: 'pass', label: '不偷看' }],
  act(g, n, form) { if (!ROLES[form]) return result(g, 'peek', n, '你今晚没有偷看'); (F(g, n).peeked = F(g, n).peeked || []).push(form); g.nd.peek = { n, k: form }; result(g, 'peek', n, `你偷看了${ROLES[form]}，夜间结束时得知结果`); } });
export default {
  name: '预女猎小',
  deck: { 普通狼人: 4, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 小女孩: 1 },
  night: () => [[wolves(), seer(), girl()], [witch()]],
  afterDawn(g) {
    const p = g.nd.peek;
    if (!p || !g.alive[p.n]) return;
    let ts = [];
    if (p.k === 'wolf') ts = g.nd.events.filter((e) => e.by === 'wolf').map((e) => e.orig);
    else ts = g.nd.events.filter((e) => e.actor && g.roles[e.actor] === p.k).map((e) => e.orig);
    tell(g, p.n, `你偷看${ROLES[p.k]}：${ts.length ? ts.map((t) => t + ' 号').join('、') : '无信息'}`);
  },
};
export { seatsOf };
