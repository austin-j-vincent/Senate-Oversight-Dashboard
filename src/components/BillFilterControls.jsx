import { BILL_CATEGORIES } from "../lib/billCategories";
import { FILTER_ROW, FILTER_INPUT, FILTER_SELECT, CLEAR_BUTTON } from "../lib/styles";

// Bills-page filter row: search + Category dropdown. Same look as the shared
// FilterControls (used by Committees/Roster), kept separate so those pages are untouched.
export default function BillFilterControls({ search, setSearch, category, setCategory }) {
  const active = search || category;
  return (
    <div style={FILTER_ROW}>
      <input
        type="text"
        placeholder="Search title, number, sponsor, or category…"
        aria-label="Search bills"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={FILTER_INPUT}
      />
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        aria-label="Filter by category"
        style={{ ...FILTER_SELECT, maxWidth: "100%", minWidth: 0, flex: "0 1 auto" }}
      >
        <option value="">All Categories</option>
        {BILL_CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
      </select>
      {active && (
        <button
          onClick={() => { setSearch(""); setCategory(""); }}
          style={{ fontFamily: "inherit", ...CLEAR_BUTTON }}
        >✕ Clear</button>
      )}
    </div>
  );
}
