// 六耳猕猴 - 预女圣僧：1 六耳猕猴，3 普狼；4 村民，1 预言家，1 女巫，1 齐天大圣，1 唐僧
// 行动顺序：普狼和六耳猕猴，齐天大圣，六耳猕猴，预言家，女巫，唐僧
// 六耳猕猴要得知齐天大圣当夜的形态，排在大圣之后；他的「保护」会改变预言家的结果，所以预言家在他之后。
// 第一轮：狼人、齐天大圣；第二轮：六耳猕猴；第三轮：预言家、女巫、唐僧（第一夜得知两个号码）。
import { wolves, seer, witch, solo, info, F, T, living, seatsOf, kill, aim, result, shuffle } from './_lib.js';
const FORMS = { war: '战神', kong: '金刚' };
const sage = () => solo({ id: 'sage', role: '齐天大圣', title: '齐天大圣请睁眼',
  text: (g, n) => ['war', 'kong'].filter((k) => F(g, n)[k]).map((k) => `「${FORMS[k]}」形态已经用过`).join('\n'),
  forms: (g, n) => [...(F(g, n).war ? [] : [{ id: 'war', label: '战神：击杀', danger: true, ...T(living(g)) }]), ...(F(g, n).kong ? [] : [{ id: 'kong', label: '金刚：保护（免于狼刀）', ...T(living(g)) }]), { id: 'pass', label: '不变身' }],
  act(g, n, form, [t]) {
    if (!FORMS[form]) return result(g, 'sage', n, '你今晚没有变身');
    F(g, n)[form] = g.night; g.nd.form = form;
    const r = aim(g, n, t, '齐天大圣');
    if (form === 'war') kill(g, r, 'kill', '齐天大圣'); else if (r) g.nd.kong = r;
    result(g, 'sage', n, form === 'war' ? `你化为战神，击杀了 ${t} 号` : `你化为金刚，保护了 ${t} 号`);
  } });
const monkey = () => solo({ id: 'monkey', role: '六耳猕猴', title: '六耳猕猴请睁眼',
  text: (g) => (g.nd.form ? `齐天大圣今晚处于「${FORMS[g.nd.form]}」形态` : '齐天大圣今晚没有变身'),
  forms: (g) => (g.nd.form === 'war' ? [{ id: 'kill', label: '刀杀', danger: true, ...T(living(g)) }, { id: 'pass', label: '不发动' }] : g.nd.form === 'kong' ? [{ id: 'protect', label: '保护', ...T(living(g)) }, { id: 'pass', label: '不发动' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form, [t]) {
    if (form === 'kill') {
      const r = aim(g, n, t, '魔变');
      if (r && g.roles[r] === '唐僧') { kill(g, n, 'kill', '袈裟', { pierce: true }); return result(g, 'monkey', n, `你刀了 ${t} 号`); }
      kill(g, r, 'knife', '魔变'); return result(g, 'monkey', n, `你刀了 ${t} 号`);
    }
    if (form === 'protect') { const r = aim(g, n, t, '魔变'); if (r) { g.nd.mprotect = r; g.nd.noPoison[r] = true; } return result(g, 'monkey', n, `你保护了 ${t} 号`); }
    result(g, 'monkey', n, '你今晚没有发动技能');
  } });
export default {
  name: '六耳猕猴 - 预女圣僧',
  deck: { 六耳猕猴: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 齐天大圣: 1, 唐僧: 1 },
  night: () => [[wolves(), sage()], [monkey()], [seer(), witch(), info({ id: 'tang', role: '唐僧', title: '唐僧请睁眼',
    text: (g) => (g.night === 1 ? `六耳猕猴和齐天大圣是 ${shuffle(g, [seatsOf(g, '六耳猕猴')[0], seatsOf(g, '齐天大圣')[0]]).join(' 号和 ')} 号（不知道谁是谁）` : '') })]],
  seerSays: (g, t) => (g.nd.mprotect === t ? '好人' : undefined),
  shield: (g, t, k) => g.nd.kong === t && k.kind === 'knife',
};
