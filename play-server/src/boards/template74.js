// 觉醒之夜：3 普狼，1 夜之贵族；4 村民，1 预言家，1 女巫，1 猎魔人，1 觉醒愚者
// 行动顺序：普狼和夜之贵族，夜之贵族，预言家，女巫，猎魔人，觉醒愚者
// 夜之贵族见面后单独「契约」；猎魔人和觉醒愚者的技能都在天亮结算，互不影响。
// 第一轮：狼人、预言家；第二轮：夜之贵族（第二夜起）、女巫；第三轮：猎魔人（第二夜起）、觉醒愚者。
import { wolves, seer, witch, pickStep, F, living, seatsOf, demonHunter, hunterPoisonProof, flip, say } from './_lib.js';
const servant = (g) => (g.mem.servant && g.alive[g.mem.servant.t] ? g.mem.servant : null);
const fool = (g) => seatsOf(g, '觉醒愚者')[0];
export default {
  name: '觉醒之夜',
  deck: { 普通狼人: 3, 夜之贵族: 1, 普通村民: 4, 预言家: 1, 女巫: 1, 猎魔人: 1, 觉醒愚者: 1 },
  setup(g) { for (const n of seatsOf(g, '觉醒愚者')) F(g, n).body = true; },
  night: (g) => [[wolves(), seer()],
    [g.night >= 2 && pickStep({ id: 'pact', role: '夜之贵族', title: '夜之贵族请睁眼', label: '契约（成为夜仆）',
      text: (g) => (servant(g) ? `夜仆 ${servant(g).t} 号仍然存活，今晚不能再选` : ''),
      cands: (g, n) => (servant(g) ? [] : living(g).filter((x) => x !== n)),
      act(g, n, t) { g.mem.servant = { t, night: g.night }; } }), witch()].filter(Boolean),
    [demonHunter({ special(g, n, r) { if (servant(g)?.t === r) { g.mem.servant = null; return true; } } })(g),
      pickStep({ id: 'proxy', role: '觉醒愚者', title: '觉醒愚者请睁眼', label: '守护', notSelf: false,
        text: (g, n) => (F(g, n).body ? '你拥有「秘密之身」' : '你已经失去「秘密之身」'),
        cands: (g, n) => (F(g, n).body ? living(g) : []),
        act(g, n, t) { g.nd.proxy = t; } })].filter(Boolean)],
  shield: hunterPoisonProof,
  dawn(g, deaths) {
    let out = deaths;
    const s = g.mem.servant;
    if (s && s.night === g.night - 1 && g.alive[s.t] && !out.some((d) => d.seat === s.t)) { out = [...out, { seat: s.t, cause: '契约' }]; g.mem.servant = null; }
    const f = fool(g);
    if (f && F(g, f).body) {
      const once = (t) => g.nd.kills.filter((k) => k.t === t).length <= 1;
      const p = g.nd.proxy;
      if (p && out.some((d) => d.seat === p) && once(p)) { out = out.filter((d) => d.seat !== p); F(g, f).body = false; }
      else if (out.some((d) => d.seat === f) && once(f)) { out = out.filter((d) => d.seat !== f); F(g, f).body = false; }
    }
    return out;
  },
  onExile(g, n) {
    if (g.roles[n] !== '觉醒愚者' || !F(g, n).body) return;
    F(g, n).body = false; flip(g, n);
    say(g, `${n} 号翻牌是觉醒愚者，用「秘密之身」免疫此次放逐`);
    return 'cancel';
  },
};
