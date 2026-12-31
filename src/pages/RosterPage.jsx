import { useState, useMemo, useCallback, memo } from "react";
import senators from "../data/senators.json";
import SenatorModal from "../components/SenatorModal";
import FilterControls from "../components/FilterControls";
import PartyLegend from "../components/PartyLegend";
import PartyTag from "../components/PartyTag";
import PageFooter from "../components/PageFooter";
import { RosterIcon } from "../components/icons";
import { getSenatorInfo, SEARCH_INDEX } from "../lib/senators";
import { fold } from "../lib/search";
import { PAGE_MAIN, EMPTY_STATE, SERIF_BODY } from "../lib/styles";

// All senators sorted A→Z by last name (first name breaks ties). Searchable text comes
// from the shared SEARCH_INDEX, folded once at import.
const ROSTER = Object.values(senators)
  .sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));

const ROW = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "10px",
  padding: "10px 16px",
  borderBottom: "1px solid var(--overlay-light)",
};

const NAME = {
  color: "var(--parchment)",
  fontFamily: SERIF_BODY,
  fontWeight: "600",
  fontSize: "14px",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const OPEN_BUTTON = {
  color: "var(--gold)",
  background: "var(--overlay-light)",
  border: "1px solid var(--border-gold)",
  borderRadius: "8px",
  padding: "4px 8px",
  display: "inline-flex",
  alignItems: "center",
  cursor: "pointer",
  flexShrink: 0,
};

// Memoized: senator records never change, so a row only re-renders if its own props do.
// This only works because `onOpen` is a stable callback and the row derives the bioguide
// itself — a per-row arrow function in the parent would be a fresh object every render and
// defeat the comparison entirely.
const RosterRow = memo(function RosterRow({ info, onOpen }) {
  const { first, last, party, state } = info;
  return (
    <div style={ROW}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
        <PartyTag party={party} state={state} style={{ flexShrink: 0 }} />
        <span style={NAME}>{first} {last}</span>
      </div>
      <button
        onClick={() => onOpen(info.bioguide)}
        aria-label={`Open ${first} ${last} dashboard`}
        title="Open dashboard"
        style={OPEN_BUTTON}
      >
        <RosterIcon size={24} />
      </button>
    </div>
  );
});

export default memo(function RosterPage({ detail, active, navigate }) {
  const [search, setSearch] = useState("");
  const [filterParty, setFilterParty] = useState("all");
  const [filterState, setFilterState] = useState("");

  const filtered = useMemo(() => {
    const q = fold(search);
    const st = fold(filterState);
    const out = [];
    for (const s of ROSTER) {
      const idx = SEARCH_INDEX[s.bioguide];
      if (q && !idx.name.includes(q) && !idx.state.includes(q)) continue;
      if (filterParty !== "all" && s.party !== filterParty) continue;
      if (st && idx.state !== st) continue;
      out.push(s);
    }
    return out;
  }, [search, filterParty, filterState]);

  // Stable across renders so RosterRow's memo holds; the row passes its own bioguide back.
  const openSenatorCard = useCallback(
    (bioguide) => navigate("senate", "roster", { detail: bioguide }),
    [navigate]
  );

  // `active` matters because this page stays mounted while hidden. Without it a URL like
  // #/senate/bills/B001288 mounts the modal inside the display:none roster subtree, where it
  // is invisible but its effect still sets body.overflow = "hidden" — leaving the page the
  // user IS looking at unable to scroll. Pre-existing; the detail segment only reaches this
  // page from the roster tab in normal use, but a hand-edited URL or stale bookmark gets there.
  const openSenator = active && detail && getSenatorInfo(detail) ? detail : null;

  return (
    <>
      <main style={PAGE_MAIN}>

        <FilterControls
          search={search} setSearch={setSearch}
          filterParty={filterParty} setFilterParty={setFilterParty}
          filterState={filterState} setFilterState={setFilterState}
        />
        <PartyLegend hint="Tap the ID card to open a senator" />

        {filtered.length === 0 ? (
          <div style={EMPTY_STATE}>
            No senators match your filters.
          </div>
        ) : (
          <div style={{
            border: "1px solid var(--border-gold)",
            borderRadius: "6px",
            overflow: "hidden",
            background: "var(--surface-rows)",
          }}>
            {filtered.map((s) => (
              <RosterRow key={s.bioguide} info={s} onOpen={openSenatorCard} />
            ))}
          </div>
        )}
      </main>

      <PageFooter source="SOURCE: Congress.gov API · congress-legislators · Roster subject to change" />

      {openSenator && <SenatorModal bioguide={openSenator} navigate={navigate} />}
    </>
  );
});
