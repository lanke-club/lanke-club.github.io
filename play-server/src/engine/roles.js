// All roles: ROLES[key] = {name, camp 好/狼/三, kind 神/民/狼, meet, leader, deathSkill, hooks…}.
// Hooks are called with (g, seat-of-this-role, …) — see hook() in core.js.
import base, { SKILLS as baseSkills } from './roles/base.js';

export const ROLES = { ...base };
export const SKILLS = { ...baseSkills };
