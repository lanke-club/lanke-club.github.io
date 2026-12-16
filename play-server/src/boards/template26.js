// 狐仙 - 预女猎阴：1 狐仙，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 阴阳使者（设第二现场：出局的人可以自由交流）
// 行动顺序：狐仙，普狼和狐仙，预言家，女巫，猎人，阴阳使者
// 狐仙在狼人见面前单独行动；阴阳使者复活的是此前已死亡的人，不影响别人：
// 第一轮狐仙；第二轮狼人、预言家；第三轮女巫、阴阳使者。
import { wolves, seer, witch, solo, F, T, others, kill, result, chose, remember, reviveStep, reviveDawn, revivedNotice } from './_lib.js';
function lured(g, n) {
  const t = chose(g, n, 'lure', g.night - 1);
  if (!t || F(g, n).lureLost) return [];
  const vs = g.votes.filter((v) => v.day === g.day && (v.kind === 'exile' || v.kind === 'pk'));
  return [...new Set(vs.flatMap((v) => Object.keys(v.cast).filter((x) => v.cast[x] === t).map(Number)))].filter((x) => g.alive[x]);
}
const fox = () => solo({ id: 'lure', role: '狐仙', title: '狐仙请睁眼',
  text(g, n) { if (F(g, n).lureLost) return '你已经永久失去了「引诱」能力'; const v = lured(g, n); const y = chose(g, n, 'lure', g.night - 1); return v.length ? `投票给被引诱的 ${y} 号的玩家：${v.join('、')} 号，你可以令其中一人死亡` : y ? `昨晚引诱了 ${y} 号，今晚不能再引诱他` : ''; },
  forms(g, n) {
    if (F(g, n).lureLost) return [{ id: 'pass', label: '知道了' }];
    const fs = [{ id: 'lure', label: '引诱', ...T(others(g, n).filter((x) => x !== chose(g, n, 'lure', g.night - 1)).concat(n).filter((x, i, a) => a.indexOf(x) === i)) }];
    if (lured(g, n).length) fs.push({ id: 'soul', label: '噬魂（令其死亡）', danger: true, ...T(lured(g, n)) });
    fs.push({ id: 'pass', label: '不发动' });
    return fs;
  },
  act(g, n, form, [t]) {
    if (form === 'lure') { remember(g, n, 'lure', t); return result(g, 'lure', n, `你引诱了 ${t} 号`); }
    if (form === 'soul') { F(g, n).lureLost = true; kill(g, t, 'kill', '狐仙', { noSkill: true }); return result(g, 'lure', n, `你令 ${t} 号死亡，之后永久失去引诱能力`); }
    result(g, 'lure', n, '你今晚没有发动技能');
  } });
export default {
  name: '狐仙 - 预女猎阴', secondScene: true,
  deck: { 狐仙: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 阴阳使者: 1 },
  night: () => [[fox()], [wolves(), seer()], [witch(), reviveStep({ id: 'yinyang', role: '阴阳使者', title: '阴阳使者请睁眼' })]],
  afterDawn: reviveDawn,
  notices: revivedNotice,
};
