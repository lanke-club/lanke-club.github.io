// 红狼王 - 预女猎主：1 红狼王，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 红衣主教
// 行动顺序：红衣主教，红狼王，普狼和红狼王，预言家，女巫，猎人
// 红衣主教（击杀/护佑警长）和红狼王【魔君】（他是警长时，女巫不知道的一刀）都只在天亮结算，互不影响：
// 第一轮：红衣主教、红狼王；第二轮：狼人、预言家；第三轮：女巫。
import { wolves, seer, witch, solo, F, T, living, seatsOf, kill, aim, result } from './_lib.js';
const cardinal = () => solo({ id: 'cardinal', role: '红衣主教', title: '红衣主教请睁眼',
  text: (g, n) => (F(g, n).cardUsed ? '【权变】已经用过了' : g.sheriff && g.alive[g.sheriff] ? `警长是 ${g.sheriff} 号` : '现在没有警长'),
  forms: (g, n) => (F(g, n).cardUsed || !g.sheriff || !g.alive[g.sheriff] ? [{ id: 'pass', label: '知道了' }] : [{ id: 'kill', label: `击杀警长 ${g.sheriff} 号`, danger: true }, { id: 'bless', label: `护佑警长 ${g.sheriff} 号` }, { id: 'pass', label: '不发动' }]),
  act(g, n, form) {
    if (form === 'pass') return result(g, 'cardinal', n, '你今晚没有发动技能');
    F(g, n).cardUsed = g.night;
    const r = aim(g, n, g.sheriff, '红衣主教');
    if (form === 'kill') kill(g, r, 'kill', '红衣主教'); else if (r) g.nd.immune[r] = true;
    result(g, 'cardinal', n, form === 'kill' ? `你击杀了警长 ${g.sheriff} 号` : `你护佑了警长 ${g.sheriff} 号`);
  } });
const redking = () => solo({ id: 'redking', title: '红狼王请睁眼', who: (g) => seatsOf(g, '红狼王').filter((n) => g.alive[n] && g.sheriff === n && !F(g, n).kingUsed),
  forms: (g) => [{ id: 'kill', label: '魔君（刀杀）', danger: true, ...T(living(g)) }, { id: 'pass', label: '不发动' }],
  act(g, n, form, [t]) { if (form !== 'kill') return result(g, 'redking', n, '你今晚没有发动魔君'); F(g, n).kingUsed = g.night; kill(g, aim(g, n, t, '魔君'), 'knife', '魔君'); result(g, 'redking', n, `你刀了 ${t} 号`); } });
export default {
  name: '红狼王 - 预女猎主',
  deck: { 红狼王: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 红衣主教: 1 },
  night: () => [[cardinal(), redking()], [wolves(), seer()], [witch()]],
};
