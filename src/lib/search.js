// Shared text-matching helpers. Kept in one place so every page folds text the same
// way — the Bills page had this privately while Roster and Committees did a bare
// toLowerCase(), so "lujan" found nothing on the tabs where Senator Luján appears.

// Lowercase and strip accents, so "lujan" matches "Luján".
export const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
