import { useState, useMemo, useEffect, memo } from "react";
import committees from "../data/committees.json";
import CopyButton from "../components/CopyButton";
import FilterControls from "../components/FilterControls";
import PartyLegend from "../components/PartyLegend";
import PartyTag from "../components/PartyTag";
import PageFooter from "../components/PageFooter";
import CollapsiblePanel from "../components/CollapsiblePanel";
import { getSenatorInfo, SEARCH_INDEX } from "../lib/senators";
import { fold } from "../lib/search";
import { PAGE_MAIN, EMPTY_STATE, MONO, SERIF_DISPLAY, SERIF_BODY } from "../lib/styles";

const COLUMN_LABEL = {
  color: "var(--text-tertiary)",
  fontSize: "10px",
  fontWeight: "700",
  letterSpacing: "0.12em",
  textTransform: "uppercase",
};

// Memoized: a committee's roster only changes when the filters change, so unrelated
// re-renders of the page skip every row.
const SenatorRow = memo(function SenatorRow({ bioguide, highlight }) {
  const info = getSenatorInfo(bioguide);
  if (!info) return null;
  const { first, last, party, state, phone, address } = info;

  return (
    <div data-bioguide={bioguide} style={{
      padding: "10px 16px",
      borderBottom: "1px solid var(--overlay-light)",
      fontSize: "13px",
      // Highlight the senator we jumped in for ("who else is on this committee with them").
      background: highlight ? "rgba(var(--border-gold-rgb), 0.14)" : "transparent",
      boxShadow: highlight ? "inset 3px 0 0 var(--gold)" : "none",
      scrollMarginTop: "80px",
      transition: "background 0.3s",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "5px" }}>
        <PartyTag party={party} state={state} style={{ flexShrink: 0 }} />
        <span style={{ color: "var(--parchment)", fontFamily: SERIF_BODY, fontWeight: "600" }}>
          {first} {last}
        </span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", paddingLeft: "4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <a href={`tel:${phone}`} style={{
            color: "var(--link)",
            textDecoration: "none",
            fontFamily: MONO,
            fontSize: "12px",
            whiteSpace: "nowrap",
          }}>{phone}</a>
          <CopyButton text={phone} label="phone" />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ color: "var(--text-tertiary)", fontSize: "11px" }}>·</span>
          <span style={{ color: "var(--text-secondary)", fontSize: "12px", lineHeight: "1.4" }}>{address}</span>
          <CopyButton text={address} label="address" />
        </div>
      </div>
    </div>
  );
});

const CommitteePanel = memo(function CommitteePanel({ committee, forceOpen, highlightBioguide }) {
  const [open, setOpen] = useState(false);
  const uniqueMembers = new Set([...committee.majority, ...committee.minority]);

  // Open programmatically when this committee is the one requested via the URL
  // (e.g. jumped here from a senator's card). Manual toggling still works afterward.
  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);

  const header = (
    <div>
      <span style={{
        color: "var(--gold)",
        fontFamily: SERIF_DISPLAY,
        fontSize: "15px",
        fontWeight: "700",
        letterSpacing: "0.02em",
      }}>{committee.name}</span>
      <span style={{
        marginLeft: "14px",
        color: "var(--text-tertiary)",
        fontSize: "12px",
        fontFamily: "'Courier Prime', monospace",
      }}>{uniqueMembers.size} senators</span>
    </div>
  );

  return (
    <CollapsiblePanel
      id={`committee-${committee.id}`}
      open={open}
      onToggle={() => setOpen((o) => !o)}
      scrollMarginTop="72px"
      header={header}
      body={() => (
        <div>
          <div style={{
            padding: "6px 16px 4px",
            borderBottom: "1px solid var(--border-gold-faint)",
            display: "flex",
            gap: "24px",
          }}>
            <span style={COLUMN_LABEL}>Senator</span>
            <span style={COLUMN_LABEL}>Phone · DC Mailing Address</span>
          </div>
          <div style={{ background: "var(--surface-rows)" }}>
            {committee.majority.map(b => <SenatorRow key={`maj-${b}`} bioguide={b} highlight={b === highlightBioguide} />)}
            <div style={{ height: "1px", background: "var(--border-gold-faint)", margin: "2px 0" }} />
            {committee.minority.map(b => <SenatorRow key={`min-${b}`} bioguide={b} highlight={b === highlightBioguide} />)}
          </div>
        </div>
      )}
    />
  );
});

export default memo(function CommitteesPage({ query = "", openCommittee = "", highlightWho = "", navigate = () => {} }) {
  const [search, setSearch] = useState("");
  const [filterParty, setFilterParty] = useState("all");
  const [filterState, setFilterState] = useState("");

  // Apply an incoming senator filter from the URL (e.g. the group icon on a roster
  // card) only when non-empty, so ordinary tab navigation never wipes the user's
  // in-progress committee filter.
  useEffect(() => {
    if (query) setSearch(query);
  }, [query]);

  // Jumped in from a committee name on a senator's card: show that committee's FULL
  // roster (clear filters), open it, and center + highlight the senator we came from
  // — "who else is on this committee with them?". Keyed on `who` too so re-jumping
  // for a different senator/committee re-centers.
  useEffect(() => {
    if (!highlightWho || !openCommittee) return;
    setSearch(""); setFilterParty("all"); setFilterState("");
    const t = setTimeout(() => {
      const panel = document.getElementById(`committee-${openCommittee}`);
      const row = panel?.querySelector(`[data-bioguide="${highlightWho}"]`);
      (row || panel)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 140);
    return () => clearTimeout(t);
  }, [highlightWho, openCommittee]);

  const filtered = useMemo(() => {
    if (!search && filterParty === "all" && !filterState) return committees;

    // Nothing is folded per member any more: the query folds once per pass and the member
    // text comes pre-folded from SEARCH_INDEX. Before, fold() ran twice for every member of
    // all 17 committees on every keystroke, and the predicate itself was rebuilt per committee.
    const q = fold(search);
    const st = fold(filterState);
    const matches = (bioguide) => {
      const info = getSenatorInfo(bioguide);
      if (!info) return false;
      const idx = SEARCH_INDEX[bioguide];
      if (q && !idx.name.includes(q) && !idx.state.includes(q)) return false;
      if (filterParty !== "all" && info.party !== filterParty) return false;
      if (st && idx.state !== st) return false;
      return true;
    };

    const out = [];
    for (const c of committees) {
      const majority = c.majority.filter(matches);
      const minority = c.minority.filter(matches);
      if (majority.length || minority.length) out.push({ ...c, majority, minority });
    }
    return out;
  }, [search, filterParty, filterState]);

  return (
    <>
      <main style={PAGE_MAIN}>

        <FilterControls
          search={search} setSearch={setSearch}
          filterParty={filterParty} setFilterParty={setFilterParty}
          filterState={filterState} setFilterState={setFilterState}
          extraActive={!!highlightWho}
          onClear={() => navigate("senate", "committees")}
        />
        <PartyLegend hint="Majority first · tap to expand" />

        {filtered.length === 0 ? (
          <div style={EMPTY_STATE}>
            No results match your filters.
          </div>
        ) : (
          filtered.map(c => (
            <CommitteePanel
              key={c.id}
              committee={c}
              forceOpen={!!openCommittee && openCommittee === c.id}
              highlightBioguide={openCommittee === c.id ? highlightWho : ""}
            />
          ))
        )}
      </main>

      <PageFooter source="SOURCE: Congress.gov API · congress-legislators · Committee membership subject to change" />
    </>
  );
});
