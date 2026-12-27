// 功勋 (第八届金狼杯赛制「勋章列表」) from what the engine saw. Returns, per seat, the medals that follow
// from the record alone, plus 待核对 notes for medals that depend on speech (悍跳、报查杀、明示身份…),
// on 大狼 or on things the engine cannot see (警告). A 待核对 medal is never awarded here: the
// 裁判长 or the post-game review adds it to the game file.
import { R, B } from './core.js';

const SEER = new Set(['预言家', '通灵师', '先知', '狐狸', '熊']);
const SEER_SPEECH = new Set(['预言家', '通灵师']); // 知几其神/火眼金睛/神目如电 only for these (注 1)

export function category(g, n) {
  if (g.camp[n] === '狼') return '狼人';
  if (g.camp[n] !== '好') return null;
  const key = g.roles[n];
  if (SEER.has(key)) return '预言家';
  if (key === '女巫') return '女巫';
  if (key === '猎人') return '猎人';
  if (key === '守卫') return '守卫';
  if (g.kind[n] === '民') return '平民';
  return '第四神位';
}

// 大狼: the board's own pick, else the one special wolf role on the board (none if several).
export function bigWolf(g) {
  if (B(g).bigWolf) return B(g).bigWolf;
  const special = [...new Set(g.seats.filter((n) => g.camp[n] === '狼' && g.roles[n] !== '普通狼人').map((n) => g.roles[n]))];
  return special.length === 1 ? special[0] : null;
}

export function medals(g) {
  const out = {}, review = [];
  for (const n of g.seats) out[n] = { medals: [], review: [] };
  if (!g.result || g.seats.some((n) => g.camp[n] === '三')) {
    if (g.result) review.push('本局有第三方，不计勋章');
    return { players: out, review };
  }
  const W = { 好人阵营: '好', 狼人阵营: '狼' }[g.result.winner];
  const win = (n) => g.camp[n] === W;
  const wolf = (n) => g.camp[n] === '狼';
  const good = (n) => g.camp[n] === '好';
  const god = (n) => good(n) && g.kind[n] === '神';
  const folk = (n) => good(n) && g.kind[n] === '民';
  const name = (n) => g.shown?.[n] || g.roles[n];
  const big = bigWolf(g);
  const deaths = g.deaths || [];
  const deathOf = (n) => deaths.find((d) => d.seat === n);
  const wolvesLeftAt = (i) => g.seats.filter((n) => wolf(n) && !deaths.slice(0, i + 1).some((d) => d.seat === n)).length;
  const lastWolfDeath = (d) => wolf(d.seat) && wolvesLeftAt(deaths.indexOf(d)) === 0;
  const nights = g.nights || [];
  const votes = g.votes || [];
  const conceded = deaths.find((d) => (d.cause === 'concede' || d.cause === 'boom') && lastWolfDeath(d));
  const aliveAt = (n, d) => !deaths.slice(0, deaths.indexOf(d)).some((x) => x.seat === n);
  // 正确投票 (注): 警长竞选投给好人、放逐投给狼；PK 单独算一次；弃票不算。最后一狼交牌 = 存活好人投对一次。
  const correct = {}, cast = {};
  for (const n of g.seats) { correct[n] = 0; cast[n] = []; }
  for (const v of votes) {
    for (const n of v.voters || []) {
      const t = v.cast[n] || 0;
      const ok = !!t && (v.kind === 'sheriff' ? good(t) : wolf(t));
      cast[n].push({ v, t, ok });
      if (ok) correct[n]++;
    }
  }
  if (conceded) for (const n of g.seats) if (good(n) && aliveAt(n, conceded)) { correct[n]++; cast[n].push({ concede: true, ok: true }); }
  const voteEvents = votes.length + (conceded ? 1 : 0);
  // who was exiled by which deciding round, and did a seat vote for it there
  const exiles = votes.filter((v) => v.exiled).map((v) => ({ v, t: v.exiled, gp: votes.find((x) => x.day === v.day && x.kind === 'exile')?.guipiao || v.guipiao || [] }));
  const joined = (n, e) => e.v.cast[n] === e.t;
  // 放逐一狼/一名好人 as 警长 (注): 归票此人（可归票对决）并在决定轮投给此人
  const sheriffExiled = (n, test) => exiles.some((e) => e.v.sheriff === n && test(e.t) && e.gp.includes(e.t) && joined(n, e));
  const elected = (n) => (g.sheriffLog || []).some((x) => x.seat === n && x.how === 'elect');
  const hadBadge = (n) => (g.sheriffLog || []).some((x) => x.seat === n);
  const badgeAt = (n, d) => { // did n hold the badge when it died
    const log = (g.sheriffLog || []); let holder = 0;
    for (const x of log) if (x.day <= (d.day || 0)) holder = x.seat;
    return holder === n;
  };
  const alive = (n) => g.alive[n];
  const aliveAtNight = (m, k) => !deaths.some((d) => d.seat === m && ((d.night && d.night < k) || (!d.night && d.day < k)));
  const knifeNight = (k) => nights.find((x) => x.n === k);
  const knifeTarget = (nt) => (nt?.events || []).filter((e) => e.by === 'wolf' && e.skill === '刀杀' && !e.blocked).map((e) => e.t);
  const killedBy = (n, cause) => deaths.filter((d) => d.cause === cause && d.actor === n);
  const add = (n, m) => out[n].medals.includes(m) || out[n].medals.push(m);
  const ask = (n, m, why) => out[n].review.push(`${m}？${why}`);
  const triggered = (t) => !!R(g, t).deathSkill; // 大狼有死后技能 → 是否触发要人看

  for (const n of g.seats) {
    const cat = category(g, n);
    const c = correct[n];
    switch (cat) {
      case '预言家': {
        const checks = g.flags[n]?.checks || [];
        const wolfChecks = checks.filter((x) => x.v && /狼/.test(x.v));
        if (elected(n) && sheriffExiled(n, wolf)) add(n, '先知先觉');
        else if (elected(n) && deaths.some((d) => d.cause === 'boom' && wolf(d.seat))) ask(n, '先知先觉', '担任警长期间有狼自爆，需核对是否由其促成');
        if (checks.length >= 3) add(n, '全知全能');
        if (SEER_SPEECH.has(g.roles[n])) {
          if (wolfChecks.some((x) => x.night === 2)) ask(n, '知几其神', `第二夜查验到 ${wolfChecks.find((x) => x.night === 2).t} 号是狼，需核对是否通过发言或警徽流公布`);
          const bigChecked = wolfChecks.find((x) => big && g.roles[x.t] === big);
          if (bigChecked) ask(n, '火眼金睛', `查验到大狼 ${bigChecked.t} 号（${big}），需核对是否公布`);
          else if (!big && wolfChecks.some((x) => g.roles[x.t] !== '普通狼人')) ask(n, '火眼金睛', '查验到特殊狼，本版型大狼未定，需核对');
          if (new Set(wolfChecks.map((x) => x.t)).size >= 2) ask(n, '神目如电', `查验到 ${[...new Set(wolfChecks.map((x) => x.t))].join('、')} 号是狼，需核对是否公布`);
        }
        if (elected(n) && alive(n) && win(n)) add(n, '君临天下');
        break;
      }
      case '女巫': {
        const p = killedBy(n, 'poison').filter((d) => wolf(d.seat));
        if (p.length) add(n, '生杀大权');
        if (c >= 3) add(n, '功同良相');
        if (g.flags[n]?.antidoteUsed) ask(n, '众神之首', '用过解药，需核对是否发言明示身份并如实报出所救号码');
        const n1 = knifeTarget(knifeNight(1));
        if (p.some(lastWolfDeath) || (n1.includes(n) && deathOf(n)?.night === 1 && p.some((d) => d.night === 1))) add(n, '绝命毒师');
        if (p.some((d) => badgeAt(d.seat, d))) add(n, '指尖生死');
        else if (p.length) ask(n, '指尖生死', `毒杀的 ${p.map((d) => d.seat).join('、')} 号若悍跳过非女巫神位则可得`);
        if (big && p.some((d) => g.roles[d.seat] === big)) add(n, '悬壶济世');
        break;
      }
      case '猎人': {
        const s = killedBy(n, 'shoot').filter((d) => wolf(d.seat));
        if (s.length) add(n, '十字准星');
        if (alive(n) && win(n)) add(n, '不怒自威');
        if (c >= 3) add(n, '刚正不阿');
        if (hadBadge(n) && sheriffExiled(n, wolf)) add(n, '赏金猎人');
        if (s.some((d) => badgeAt(d.seat, d) || lastWolfDeath(d))) add(n, '纯银子弹');
        else if (s.length) ask(n, '纯银子弹', `枪杀的 ${s.map((d) => d.seat).join('、')} 号若悍跳过非猎人神位则可得`);
        const bs = s.find((d) => big && g.roles[d.seat] === big);
        if (bs && !triggered(bs.seat)) add(n, '光荣之役');
        else if (bs) ask(n, '光荣之役', `枪杀大狼 ${bs.seat} 号，需核对其死后技能是否触发`);
        if (!s.length) ask(n, '十字准星', '若参与放逐了悍跳猎人的狼则可得');
        break;
      }
      case '守卫': {
        // 成功守护 (注 2): 所守的好人当夜成为狼刀对象（同守同救致死除外）
        const ok = [];
        for (const nt of nights) {
          const gd = (nt.events || []).find((e) => e.actor === n && e.skill === '守护' && !e.blocked);
          if (!gd || !good(gd.t) || !knifeTarget(nt).includes(gd.t)) continue;
          const saved = (nt.events || []).some((e) => e.skill === '解药' && e.t === gd.t && !e.blocked);
          if (saved) continue;
          ok.push({ night: nt.n, t: gd.t, died: (nt.deaths || []).some((d) => d.seat === gd.t) });
        }
        if (ok.length) add(n, '铜墙铁壁');
        if (alive(n) && win(n)) add(n, '不动如山');
        if (c >= 3) add(n, '玄铁令牌');
        if (win(n) && ok.some((x) => god(x.t) && !x.died)) add(n, '定海神针');
        const lastFolk = ok.find((x) => folk(x.t) && !x.died && g.seats.filter((m) => folk(m) && aliveAtNight(m, x.night)).length === 1);
        if (win(n) && lastFolk) add(n, '万夫莫开');
        else ask(n, '万夫莫开', '若参与放逐了悍跳守卫的狼则可得');
        if (ok.length >= 2) add(n, '神盾特工');
        break;
      }
      case '平民': {
        ask(n, '明正典刑', '若参与放逐了悍跳神位的狼则可得');
        if (exiles.some((e) => wolf(e.t) && joined(n, e) && lastWolfDeath(deathOf(e.t) || {})) || (conceded && aliveAt(n, conceded))) add(n, '天生我材');
        if (c >= 2) add(n, '呕心沥血');
        ask(n, '清者自清', '若被悍跳的狼假报查杀（存活或被刀）、或被假报金银水但投对两次则可得');
        const d = deathOf(n);
        if (hadBadge(n) && sheriffExiled(n, wolf)) add(n, '布衣天子');
        else if (d && hadBadge(n)) {
          const log = g.sheriffLog || [], i = log.findLastIndex((y) => y.seat === n), next = log[i + 1];
          if (next && next.how === 'pass' && good(next.seat)) add(n, '布衣天子');
        }
        const mine = cast[n];
        if (voteEvents >= 3 && mine.length && mine.every((x) => x.ok) && alive(n) && win(n)) {
          if (conceded && votes.length < 3) ask(n, '青云之志', '全部投对、存活获胜，但须把交牌算作一次投票才满三次');
          else add(n, '青云之志');
        }
        break;
      }
      case '第四神位': {
        if (alive(n) && win(n)) add(n, '孤胆英雄');
        if (c >= 3) add(n, '王命旗牌');
        const uses = nights.flatMap((nt) => (nt.events || []).filter((e) => e.actor === n && !e.blocked));
        const selfDie = (e) => deaths.some((d) => d.seat === n && d.night && nights.find((x) => x.n === d.night)?.events?.includes(e));
        const normal = uses.filter((e) => !selfDie(e));
        if (normal.length >= 2) add(n, '中流砥柱');
        else if (normal.length === 1 || deaths.some((d) => d.actor === n)) ask(n, '中流砥柱', '发动过技能，若是全局限一次的主动技能（且未致自己死亡）则可得');
        const kills = deaths.filter((d) => d.actor === n && wolf(d.seat));
        if (kills.length) add(n, '斩妖除魔');
        else ask(n, '斩妖除魔', '若参与放逐了悍跳自己身份的狼则可得');
        if (uses.length) ask(n, '逆流挽舟', '若技能阻止了好人死亡或复活了好人则可得');
        const bk = kills.find((d) => big && g.roles[d.seat] === big);
        if (bk && !triggered(bk.seat)) add(n, '天道威仪');
        else if (bk) ask(n, '天道威仪', `击杀大狼 ${bk.seat} 号，需核对其死后技能是否触发`);
        break;
      }
      case '狼人': {
        const wolves = g.seats.filter(wolf);
        if (win(n) && alive(n) && wolves.filter(alive).length === 1) add(n, '深水谍影');
        if (win(n)) ask(n, '鬼神莫测', '若悍跳过一个非预言家的神则可得');
        const boomed = deaths.some((d) => d.seat === n && d.cause === 'boom');
        const mine = cast[n];
        if (win(n) && !boomed && mine.every((x) => x.t && (x.v.kind === 'sheriff' ? wolf(x.t) : good(x.t)))) {
          if (mine.length) add(n, '铁血冲锋'); else ask(n, '铁血冲锋', '整局没有投过票，需核对');
        }
        const bd = deaths.find((d) => d.seat === n && d.cause === 'boom');
        if (bd && deaths.some((d) => d.cause === 'knife' && d.night === bd.day + 1 && god(d.seat))) add(n, '爆破专家');
        if (alive(n) && win(n) && g.result.why === '绑票') add(n, '钢铁洪流');
        const special = deaths.filter((d) => d.actor === n && god(d.seat) && d.cause !== 'knife');
        const active = nights.flatMap((nt) => (nt.events || []).filter((e) => e.actor === n && !e.blocked && e.skill !== '刀杀'));
        if (special.length || active.length >= 2) add(n, '绝阵诛仙');
        if (wolves.length && deaths.some((d) => good(d.seat) && d.cause === 'exile' && wolves.filter((w) => w !== n).every((w) => !aliveAt(w, d)) && aliveAt(n, d))) ask(n, '狼人之光', '作为最后一狼时有好人被放逐，需核对是否由其促成（或接查杀后）');
        else ask(n, '狼人之光', '若接预言家查杀后使好人被放逐或自尽则可得');
        // 圆月弯刀: 参与并成功刀杀至少三神或三民 — 当夜存活、和狼队一起刀
        const bd0 = deaths.find((d) => d.seat === n && d.cause === 'boom'); // 法典 第三十七条: 自爆的狼下一夜仍参与狼人行动
        const knifed = deaths.filter((d) => d.cause === 'knife' && d.night && (aliveAtNight(n, d.night) || (bd0 && bd0.day === d.night - 1)));
        if (knifed.filter((d) => god(d.seat)).length >= 3 || knifed.filter((d) => folk(d.seat)).length >= 3) {
          if ((R(g, n).meet || 'meet') === 'meet') add(n, '圆月弯刀'); else ask(n, '圆月弯刀', '不和狼队见面，需核对是否参与刀人');
        }
        if (elected(n) && sheriffExiled(n, good)) add(n, '狼队精英');
        if (win(n) && wolves.every(alive)) add(n, '群狼盛宴');
        ask(n, '诸神黄昏', '若悍跳一个非预言家的神并使真神被放逐则可得');
        if (elected(n) && alive(n) && win(n)) add(n, '杀道至尊');
        break;
      }
    }
  }
  // only keep 待核对 notes that could matter: speech-dependent ones for every role are noise
  for (const n of g.seats) out[n].review = out[n].review.filter((x) => !/^(明正典刑|清者自清|鬼神莫测|诸神黄昏|狼人之光|十字准星|万夫莫开|斩妖除魔)？若/.test(x));
  review.push('悍跳类功勋（明正典刑、清者自清、鬼神莫测、诸神黄昏、狼人之光，以及十字准星、万夫莫开、斩妖除魔的悍跳条件）需对照录像核对');
  review.push('获得「警告」及以上处罚的玩家不得勋章，需裁判长确认');
  review.push('本场最佳（MVP）、鼓励奖由裁判长评定后补录');
  if (!big && g.seats.some((n) => g.camp[n] === '狼' && g.roles[n] !== '普通狼人')) review.push('本版型大狼未指定（有多种特殊狼），火眼金睛/悬壶济世/光荣之役/天道威仪需人工判定');
  return { players: out, review };
}
