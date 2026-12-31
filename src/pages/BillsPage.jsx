import { useState, useMemo, memo } from "react";
import BillFilterControls from "../components/BillFilterControls";
import CategoryLegend, { CategoryPill } from "../components/CategoryLegend";
import PageFooter from "../components/PageFooter";
import CollapsiblePanel from "../components/CollapsiblePanel";
import { BILLS, billLabel } from "../lib/bills";
import { getCategory } from "../lib/billCategories";
import { formatDateNumeric } from "../lib/format";
import { fold } from "../lib/search";
import { PAGE_MAIN, EMPTY_STATE, SERIF_DISPLAY } from "../lib/styles";

const PAGE_SIZE = 50;

// "S. 5696" / "s5696" / "5696" all match: compare with spaces and periods stripped.
const numberKey = (s) => s.toLowerCase().replace(/[\s.]/g, "");

// Matches from the start of the number, so "S. 50" doesn't also find S. 150 or S.Res. 50.
function matchesNumber(bill, qNum) {
  if (!bill.number || !qNum) return false;
  return numberKey(`${bill.type}${bill.number}`).startsWith(qNum) || bill.number.startsWith(qNum);
}

// Takes a query prepared once per filter pass rather than per bill — fold() and
// numberKey() were both re-running for all ~200 rows on every keystroke.
function matchesSearch(bill, { folded, num }) {
  if (!folded) return true;
  const cat = getCategory(bill.category);
  const text = [bill.title, bill.sponsor?.name, cat.name, cat.abbr]
    .filter(Boolean)
    .some((f) => fold(f).includes(folded));
  return text || matchesNumber(bill, num);
}

// Collapsed bill row, styled after CommitteePanel. The expanded card is a placeholder until
// the card design pass. Memoized: bill objects never change, so rows only re-render when
// opened or closed.
const BillPanel = memo(function BillPanel({ bill }) {
  const [open, setOpen] = useState(false);
  const date = formatDateNumeric(bill.introducedDate);

  const header = (
    <div style={{ minWidth: 0 }}>
      {/* Flex-wrap so a date that drops below a long title starts flush left. */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: "14px", rowGap: "2px" }}>
        <span style={{
          color: bill.placeholder ? "var(--text-muted)" : "var(--gold)",
          fontFamily: SERIF_DISPLAY,
          fontSize: "15px",
          fontWeight: "700",
          letterSpacing: "0.02em",
        }}>{billLabel(bill)}</span>
        {date && (
          <span style={{
            color: "var(--text-tertiary)",
            fontSize: "12px",
            fontFamily: "'Courier Prime', monospace",
            whiteSpace: "nowrap",
          }}>{date}</span>
        )}
      </div>
      <div style={{ marginTop: "7px" }}>
        <CategoryPill name={bill.category} />
      </div>
    </div>
  );

  return (
    <CollapsiblePanel
      open={open}
      onToggle={() => setOpen((o) => !o)}
      header={header}
      buttonStyle={{ fontFamily: "inherit", gap: "12px" }}
      chevronStyle={{ flexShrink: 0 }}
      body={() => (
        <div style={{
          padding: "14px 20px",
          background: "var(--surface-rows)",
          color: "var(--text-faint)",
          fontSize: "13px",
          fontStyle: "italic",
        }}>
          Bill details coming soon.
        </div>
      )}
    />
  );
});

// Memoized: it takes no props, so App's re-render on every route change skips it.
export default memo(function BillsPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Any filter change starts the list back at the first 50.
  const updateSearch = (v) => { setSearch(v); setVisibleCount(PAGE_SIZE); };
  const updateCategory = (v) => { setCategory(v); setVisibleCount(PAGE_SIZE); };

  const filtered = useMemo(() => {
    const raw = search.trim();
    const q = { folded: fold(raw), num: numberKey(raw) };
    return BILLS.filter((b) => (!category || getCategory(b.category).name === category) && matchesSearch(b, q));
  }, [search, category]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <>
      <main style={PAGE_MAIN}>

        <BillFilterControls
          search={search} setSearch={updateSearch}
          category={category} setCategory={updateCategory}
        />
        <CategoryLegend hint="Newest first · tap to expand" />

        {filtered.length === 0 ? (
          <div style={EMPTY_STATE}>
            No bills match your filters.
          </div>
        ) : (
          <>
            {visible.map((b) => <BillPanel key={b.id} bill={b} />)}

            <div style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px",
              marginTop: "16px",
            }}>
              <span aria-live="polite" style={{ color: "var(--text-tertiary)", fontSize: "11px", fontFamily: "'Courier Prime', monospace" }}>
                Showing {visible.length} of {filtered.length}
              </span>
              {hasMore && (
                <button
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  style={{
                    fontFamily: "inherit",
                    color: "var(--gold)",
                    background: "var(--overlay-light)",
                    border: "1px solid var(--border-gold)",
                    borderRadius: "8px",
                    padding: "8px 18px",
                    fontSize: "13px",
                    fontWeight: "700",
                    letterSpacing: "0.04em",
                    cursor: "pointer",
                  }}
                >Load 50 More</button>
              )}
            </div>
          </>
        )}
      </main>

      <PageFooter source="SOURCE: Congress.gov API · Bill data is placeholder" />

    </>
  );
});
