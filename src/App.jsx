import meta from "./data/meta.json";
import { congressLabel } from "./lib/format";
import { useHashRoute, CHAMBER_LABELS, TAB_LABELS } from "./hooks/useHashRoute";
import ChamberSwitch from "./components/ChamberSwitch";
import TabBar from "./components/TabBar";
import UnderConstruction from "./components/UnderConstruction";
import CommitteesPage from "./pages/CommitteesPage";
import RosterPage from "./pages/RosterPage";
import BillsPage from "./pages/BillsPage";
import { SERIF_DISPLAY } from "./lib/styles";

// Static: meta.json is fixed at build time, so this is computed once at import.
const CONGRESS_LABEL = congressLabel(meta.congress);

// The built pages, in render order. Adding the House equivalents later is an entry here
// rather than a fourth copy of the wrapper/boolean/ternary trio this replaced.
//   chamber + tab : when this page is the visible one
//   title         : header text while it is showing
//   render        : given the route, returns the page element
const PAGES = [
  {
    id: "committees",
    chamber: "senate",
    tab: "committees",
    // Was "… Oversight Contact Directory" — the old app name, left behind by the rename and
    // the most visible instance of it, since Committees is the default tab and this is also
    // the fallback header for every (unbuilt) House tab.
    title: ({ chamber }) => `${CHAMBER_LABELS[chamber]} Committees`,
    render: ({ query, committee, who, navigate }) => (
      <CommitteesPage query={query} openCommittee={committee} highlightWho={who} navigate={navigate} />
    ),
  },
  {
    id: "roster",
    chamber: "senate",
    tab: "roster",
    title: () => "Senate Roster",
    render: ({ detail, navigate }, active) => <RosterPage detail={detail} active={active} navigate={navigate} />,
  },
  {
    id: "bills",
    chamber: "senate",
    tab: "bills",
    title: () => "Senate Bill Tracker",
    render: () => <BillsPage />,
  },
];

const SHELL = {
  minHeight: "100vh",
  background: "var(--bg-navy)",
  backgroundImage: "radial-gradient(ellipse at 20% 0%, var(--glow-top) 0%, transparent 60%), radial-gradient(ellipse at 80% 100%, var(--glow-bottom) 0%, transparent 60%)",
  fontFamily: "'Source Sans 3', 'Helvetica Neue', sans-serif",
  color: "var(--ink)",
};

const HEADER = {
  padding: "calc(10px + env(safe-area-inset-top)) 20px 10px",
  borderBottom: "1px solid var(--border-gold)",
  background: "var(--surface-header)",
  position: "sticky",
  top: 0,
  zIndex: 100,
  backdropFilter: "blur(12px)",
};

const HEADER_INNER = {
  maxWidth: "var(--container)",
  margin: "0 auto",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
};

const EYEBROW = {
  fontSize: "9px",
  letterSpacing: "0.2em",
  color: "var(--text-eyebrow)",
  fontWeight: "700",
  textTransform: "uppercase",
  marginBottom: "2px",
};

const TITLE = {
  fontFamily: SERIF_DISPLAY,
  fontSize: "clamp(14px, 2.5vw, 18px)",
  color: "var(--gold)",
  margin: 0,
  fontWeight: "700",
  lineHeight: 1.2,
};

export default function App() {
  const route = useHashRoute();
  const { chamber, tab, navigate } = route;

  const activePage = PAGES.find((p) => p.chamber === chamber && p.tab === tab) || null;
  // An unbuilt tab names itself ("House Bills") rather than borrowing the first page's
  // title. The old fallback was the generic app name, which read fine on any tab; the
  // renamed titles are tab-specific, so falling back to one of them would caption the
  // Bills placeholder "House Committees".
  const title = activePage
    ? activePage.title(route)
    : `${CHAMBER_LABELS[chamber]} ${TAB_LABELS[tab]}`;

  return (
    <div style={SHELL}>
      {/* Slim sticky header: title (left) + chamber switch (right) */}
      <header style={HEADER}>
        <div style={HEADER_INNER}>
          <div>
            {/* Reads meta.json, written by the data fetch — so it labels the roster actually
                on screen rather than whatever Congress the calendar says it is today. */}
            {CONGRESS_LABEL && (
              <div style={EYEBROW}>{CONGRESS_LABEL}</div>
            )}
            <h1 style={TITLE}>
              {title}
            </h1>
          </div>
          <ChamberSwitch chamber={chamber} onChange={(c) => navigate(c, tab)} />
        </div>
      </header>

      {/* Routed content + bottom runway so the fixed TabBar always lands in dead space.
          Built pages stay mounted (hidden via display:none) so filter state, open panels,
          and scroll position survive tab and chamber switches. */}
      <div style={{ paddingBottom: "calc(110px + env(safe-area-inset-bottom))" }}>
        {PAGES.map((p) => (
          <div key={p.id} style={{ display: p === activePage ? "" : "none" }}>
            {p.render(route, p === activePage)}
          </div>
        ))}
        {!activePage && (
          <UnderConstruction label={`${CHAMBER_LABELS[chamber]} · ${TAB_LABELS[tab]}`} />
        )}
      </div>

      <TabBar tab={tab} onChange={(t) => navigate(chamber, t)} />
    </div>
  );
}
