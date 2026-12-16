// What every special role is: name, 阵营 (camp 好/狼/三) and 属性 (kind 神/民/狼/三), plus the traits the
// engine itself checks. Night skills and board-specific effects live in the board files (src/boards/).
//   leader: 【首领】不可以成为「刀杀」对象，也不可以「自爆」
//   meet:   'none' = does not open eyes with the wolves;  awaken: gets 【狼刀】 once the other wolves are dead
//   boom:   may 自爆 (only roles that say so)
//   good:   the seer is told 好人 (every role below that says so in its text)

import { F, livingOf } from '../core.js';
import { boomAct } from './base.js';

const W = (name, o = {}) => ({ name, camp: '狼', kind: '狼', ...o });
const G = (name, o = {}) => ({ name, camp: '好', kind: '神', ...o });
const V = (name, o = {}) => ({ name, camp: '好', kind: '民', ...o });
const X = (name, o = {}) => ({ name, camp: '三', kind: '三', ...o });
const L = { leader: true };
const A = { meet: 'none', awaken: true };
const boom = (o) => ({ dayActs: (g, n) => [boomAct(g, n, o)] });
const good = { seerSays: (g, n, t) => (t === n ? '好人' : null) };

export default {
  // ---- 狼
  梦魇: W('梦魇', L), 恶魔: W('恶魔', L), 黑蝙蝠: W('黑蝙蝠', L), 恶灵骑士: W('恶灵骑士', L), 狼美人: W('狼美人', L),
  石像鬼: W('石像鬼', A), 机械狼: W('机械狼', { ...A, hideGun: true, deathSkill: 'mechgun' }), 隐狼: W('隐狼', { ...A, ...good }),
  种狼: W('种狼', L), 狼外婆: W('狼外婆', L), 天狗: W('天狗', L), 狐仙: W('狐仙', L), 邪恶商人: W('邪恶商人', { ...L, hideGun: true }),
  魔狼: W('魔狼', L), 血月使徒: W('血月使徒', boom()), 狼兄: W('狼兄', L), 狼弟: W('狼弟', { ...L, meet: 'none' }),
  大灰狼: W('大灰狼', { ...L, ...A }), 狼巫: W('狼巫', L), 混沌之魔: W('混沌之魔', L), 帝尊魔皇: W('帝尊魔皇', A),
  幽灵: W('幽灵', L), 雪狼: W('雪狼', { ...A, deathSkill: 'storm' }), 侍僧: W('侍僧', L), 邪恶使徒: W('邪恶使徒', L),
  巨人: W('巨人', { ...L, deathSkill: 'wild' }), 年兽: W('年兽', L), 红狼王: W('红狼王', L), 六耳猕猴: W('六耳猕猴', L),
  冥狼: W('冥狼', L), 吞星者: W('吞星者', L), 巫医: W('巫医', L), 利维坦: W('利维坦', L), 狼父: W('狼父', boom()),
  狼子: W('狼子', { ...A, hideGun: true }), 食尸鬼: W('食尸鬼', L), 幻术师: W('幻术师', L), AI狼: W('AI狼', A),
  虎: W('虎', A), 大狼: W('大狼', L), 鬼蜘蛛: W('鬼蜘蛛', L), 邪神: W('邪神', A), 埃里倪斯: W('复仇女神', { ...L, meet: 'none' }),
  盗梦幽灵: W('盗梦幽灵', L), 寂夜导师: W('寂夜导师', A), 狼鸦之爪: W('狼鸦之爪', { ...L, meet: 'none' }), 假面: W('假面', A),
  寻香魅影: W('寻香魅影', A), 夜之贵族: W('夜之贵族', L), 蚀日侍女: W('蚀日侍女', A),
  // ---- 神
  九尾妖狐: G('九尾妖狐'), 骑士: G('骑士'), 魔术师: G('魔术师'), 摄梦人: G('摄梦人'), 潜行者: G('潜行者'), 禁言长老: G('禁言长老'),
  守墓人: G('守墓人'), 通灵师: G('通灵师'), 狐狸: G('狐狸'), 熊: G('熊'), 先知: G('先知'), 乌鸦: G('乌鸦'), 小红帽: G('小红帽'),
  月女: G('月女'), 阴阳使者: G('阴阳使者'), 猎魔人: G('猎魔人'), 花蝴蝶: G('花蝴蝶'), 黑市商人: G('黑市商人', { hideGun: true }),
  奇迹商人: G('奇迹商人'), 占卜师: G('占卜师'), 纯白之女: G('纯白之女'), 灵鹿: G('灵鹿'), 审判官: G('审判官'), 九天圣人: G('九天圣人'),
  小女孩: G('小女孩'), 公爵: G('公爵'), 牧师: G('牧师'), 护教军: G('护教军'), 小精灵: G('小精灵'), 门神: G('门神'),
  红衣主教: G('红衣主教'), 齐天大圣: G('齐天大圣'), 唐僧: G('唐僧'), 祭司: G('祭司'), 守夜人: G('守夜人'), 术士: G('术士'),
  沉思者: G('沉思者'), 教父: G('教父'), 流浪汉: G('流浪汉', { deathSkill: 'vagrant' }), 科学家: G('科学家'), 龙: G('龙'),
  雅典娜: G('雅典娜'), 圣徒: G('圣徒'), 驱鬼师: G('驱鬼师'), 白昼学者: G('白昼学者'), 舞者: G('舞者'), 觉醒预言家: G('觉醒预言家'),
  觉醒愚者: G('觉醒愚者'), 流光伯爵: G('流光伯爵'), 子狐: G('子狐'), 河豚: G('河豚'), 白猫: G('白猫'),
  // ---- 民
  混血儿: V('混血儿', good), 野孩子: V('野孩子'), 老流氓: V('老流氓'), 影子: V('影子'), 羊驼: V('羊驼'),
  // ---- 第三方 (and roles whose side is decided in game)
  盗贼: V('盗贼'), 丘比特: V('丘比特', good), 咒狐: X('咒狐'), 鬼魂新娘: X('鬼魂新娘', good), 吹笛者: X('吹笛者', { kind: '民', ...good }),
  异形: X('异形'), 开膛手杰克: X('开膛手杰克', good), 怪人: X('怪人', { kind: '民', ...good }), 变脸师: X('变脸师', good), 猫: X('猫'),
};
export { F, livingOf };
