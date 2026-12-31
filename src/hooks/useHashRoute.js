import { useCallback, useEffect, useState } from "react";

// Hash route shape: #/<chamber>/<tab>[/<detail>][?q=<query>]
//   e.g. #/senate/committees, #/senate/roster/B001288, #/senate/committees?q=Tim+Scott
// `detail` is an optional third segment (the open senator card on the roster);
// `query` is an optional pre-applied filter (e.g. jumping to Committees for a senator).
export const CHAMBERS = ["senate", "house"];
export const TABS = ["roster", "bills", "committees"];
export const CHAMBER_LABELS = { senate: "Senate", house: "House" };
export const TAB_LABELS = { roster: "Roster", bills: "Bills", committees: "Committees" };
const DEFAULT = { chamber: "senate", tab: "committees" };

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [path, queryString = ""] = raw.split("?");
  const parts = path.split("/");
  const params = new URLSearchParams(queryString);
  const chamber = CHAMBERS.includes(parts[0]) ? parts[0] : DEFAULT.chamber;
  const tab = TABS.includes(parts[1]) ? parts[1] : DEFAULT.tab;
  const detail = parts[2] ? decodeURIComponent(parts[2]) : null;
  const query = params.get("q") || "";
  const committee = params.get("c") || "";   // committee panel to auto-open (Committees tab)
  const who = params.get("who") || "";       // bioguide to center + highlight within that panel
  return { chamber, tab, detail, query, committee, who };
}

function toHash({ chamber, tab, detail, query, committee, who }) {
  let h = `#/${chamber}/${tab}`;
  if (detail) h += `/${encodeURIComponent(detail)}`;
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (committee) params.set("c", committee);
  if (who) params.set("who", who);
  const qs = params.toString();
  if (qs) h += `?${qs}`;
  return h;
}

// Tiny dependency-free hash router. Returns { chamber, tab, detail, query, navigate }.
// Shareable/bookmarkable URLs, working back button, refresh-safe — no server config.
export function useHashRoute() {
  const [route, setRoute] = useState(parseHash);

  useEffect(() => {
    // Normalize a bare/invalid hash to the canonical default on first load.
    const canonical = toHash(parseHash());
    if (window.location.hash !== canonical) {
      window.history.replaceState(null, "", canonical);
    }
    // Bail out when a hashchange resolves to the same route. Browsers fire hashchange for
    // things that do not change any field we read, and a fresh object from setRoute would
    // re-render every page even though nothing moved.
    const onChange = () => setRoute((prev) => {
      const next = parseHash();
      const same = Object.keys(next).every((k) => next[k] === prev[k]);
      return same ? prev : next;
    });
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  // navigate(chamber, tab, { detail, query }) — the third arg is optional so existing
  // two-arg callers keep emitting clean #/<chamber>/<tab> hashes.
  //
  // useCallback with no deps, so the identity is stable for the life of the app. This is
  // load-bearing rather than cosmetic: navigate is handed to every page, so a fresh function
  // each render made every child's props compare unequal and turned memo() into pure
  // overhead — it has to be stable BEFORE memoizing anything downstream is worth doing.
  const navigate = useCallback((chamber, tab, opts = {}) => {
    window.location.hash = toHash({ chamber, tab, detail: opts.detail, query: opts.query, committee: opts.committee, who: opts.who });
  }, []);

  return { ...route, navigate };
}
