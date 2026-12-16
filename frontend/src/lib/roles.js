// Role names mirror backend/huhu/auth.py ROLES; the server always enforces access.
export const TEAM = ["owner", "admin", "staff"];
export const isTeam = (me) => !!me && TEAM.includes(me.role);
export const isAdmin = (me) => !!me && (me.role === "owner" || me.role === "admin");
