// 食尸鬼 - 预女猎浪：1 食尸鬼，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 流浪汉
// 行动顺序：普狼和食尸鬼，食尸鬼，预言家，女巫，猎人，流浪汉
// 食尸鬼见面后得知刀口的具体身份；第一轮：狼人、预言家；第二轮：食尸鬼、女巫。流浪汉【无畏】是死后技能。
import { wolves, seer, witch, info, identity } from './_lib.js';
export default {
  name: '食尸鬼 - 预女猎浪',
  deck: { 食尸鬼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 流浪汉: 1 },
  night: () => [[wolves(), seer()], [info({ id: 'tongue', role: '食尸鬼', title: '食尸鬼请睁眼', text: (g) => (g.nd.knife ? `今晚被刀的 ${g.nd.knife} 号是${identity(g, g.nd.knife)}` : '今晚没有人被刀') }), witch()]],
};
