// 狼外婆 - 预女猎红：1 狼外婆，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 小红帽
// 行动顺序：普狼和狼外婆，狼外婆，预言家，女巫，猎人，小红帽
// 狼外婆见面后伪装，会改变预言家当夜的查验结果，所以预言家在她之后；小红帽要知道当夜是否即将失去生命，
// 排在女巫之后。第一轮：狼人；第二轮：狼外婆、女巫；第三轮：预言家、小红帽。
import { wolves, seer, witch, pickStep, info, F, M, seatsOf, preview } from './_lib.js';
const granny = (g) => seatsOf(g, '狼外婆')[0];
export default {
  name: '狼外婆 - 预女猎红',
  deck: { 狼外婆: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 小红帽: 1 },
  night: () => [[wolves()], [pickStep({ id: 'disguise', role: '狼外婆', title: '狼外婆请睁眼', label: '伪装', notSelf: false, act(g, n, t) { M(g, 'disguise', []).push(t); } }), witch()],
    [seer(), info({ id: 'hood', role: '小红帽', title: '小红帽请睁眼', text(g, n) {
      preview(g);
      const hit = F(g, n).lifeLost || g.nd.previewLost.includes(n);
      return hit ? `你已经或即将失去一条生命。大狼是 ${granny(g)} 号` : '你今晚没有失去生命';
    } })]],
  setup(g) { for (const n of seatsOf(g, '小红帽')) F(g, n).extraLife = 1; },
  seerSays(g, t, v) { if (g.alive[granny(g)] && M(g, 'disguise', []).includes(t)) return v === '狼人' ? '好人' : '狼人'; },
  onDeath(g, n) { if (g.roles[n] === '狼外婆') M(g, 'immortal', { on: true }).on = true; },
  shield: (g, t) => M(g, 'immortal', {}).on && g.camp[t] === '狼' && g.kind[t] === '狼',
};
