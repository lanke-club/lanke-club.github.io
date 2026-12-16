// All roles: ROLES[key] = {name, camp 好/狼/三, kind 神/民/狼/三, leader, meet, deathSkill, hooks…}.
// Role hooks are called with (g, seat-of-this-role, …) — see hook() in core.js.
import base, { SKILLS as baseSkills } from './roles/base.js';
import meta from './roles/meta.js';
import { SKILLS as moreSkills } from './roles/skills.js';

export const ROLES = { ...meta, ...base };
export const SKILLS = { ...baseSkills, ...moreSkills };
