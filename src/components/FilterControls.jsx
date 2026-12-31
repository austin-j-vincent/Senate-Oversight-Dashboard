import { ALL_STATES } from "../lib/senators";
import { FILTER_ROW, FILTER_INPUT, FILTER_SELECT, CLEAR_BUTTON } from "../lib/styles";

// Shared search / party / state filter row used by the Committees and Roster pages.
// onClear is an optional extra reset hook (Committees uses it to also drop the URL
// highlight/committee params so Clear fully resets a jumped-in view).
export default function FilterControls({ search, setSearch, filterParty, setFilterParty, filterState, setFilterState, onClear, extraActive = false }) {
  const active = search || filterParty !== "all" || filterState || extraActive;
  return (
    <div style={FILTER_ROW}>
      <input
        type="text"
        placeholder="Search senator or state…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={FILTER_INPUT}
      />
      <select
        value={filterParty}
        onChange={(e) => setFilterParty(e.target.value)}
        style={FILTER_SELECT}
      >
        <option value="all">All Parties</option>
        <option value="R">Republican</option>
        <option value="D">Democrat</option>
        <option value="I">Independent</option>
      </select>
      <select
        value={filterState}
        onChange={(e) => setFilterState(e.target.value)}
        style={FILTER_SELECT}
      >
        <option value="">All States</option>
        {ALL_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      {active && (
        <button
          onClick={() => { setSearch(""); setFilterParty("all"); setFilterState(""); onClear?.(); }}
          style={CLEAR_BUTTON}
        >✕ Clear</button>
      )}
    </div>
  );
}
