// Shared senator/committee helpers used by both the Committees and Roster pages.
// Senators are keyed by bioguideId; committee rosters reference those ids.
import senators from "../data/senators.json";
import committees from "../data/committees.json";
import { fold } from "./search";

// Sorted, de-duped list of the states represented — static (data is fixed at build).
export const ALL_STATES = [...new Set(Object.values(senators).map((s) => s.state))].sort();

export function getSenatorInfo(bioguide) {
  return senators[bioguide] || null;
}

// Pre-folded searchable text, keyed by bioguide. Built once at import because the data is
// fixed at build time — folding a senator's name per keystroke was repeated work that could
// never produce a different answer. Shared so Roster and Committees fold identically.
export const SEARCH_INDEX = Object.fromEntries(
  Object.values(senators).map((s) => [s.bioguide, { name: fold(`${s.first} ${s.last}`), state: fold(s.state) }])
);

export function partyColor(party) {
  if (party === "R") return "var(--party-r)";
  if (party === "D") return "var(--party-d)";
  return "var(--party-i)";
}

export function partyLabel(party, state) {
  return `${party}-${state}`;
}

// Committees this senator sits on, in committees.json (UI display) order.
export function committeesForSenator(bioguide) {
  return committees.filter(
    (c) => c.majority.includes(bioguide) || c.minority.includes(bioguide)
  );
}
