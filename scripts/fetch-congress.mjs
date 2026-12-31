// Build-time data fetch: makes the Congress.gov API the source of truth for the
// dashboard. Writes static JSON the app imports — the API key is used ONLY here
// (build env), never shipped to the browser. Run with: npm run fetch-data
//
// Sources:
//   - Members (roster, party, state, phone, DC office address, photo, official website,
//       leadership role): Congress.gov API  /member?currentMember=true  +  /member/{bioguideId}
//   - Committee rosters (majority/minority) — the Congress API has NO roster data,
//       so this comes from theunitedstates/congress-legislators (bioguideId-keyed).
//   - Senate class + next-election year: congress-legislators legislators-current.yaml
//       (the API terms carry neither class nor the term end year).
//
// Resilient by design: on any failure it leaves the committed JSON untouched so the
// build still succeeds with last-known-good data.
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { existsSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { load as yamlLoad } from "js-yaml";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "src", "data");
const API = "https://api.congress.gov/v3";
const KEY = process.env.CONGRESS_API_KEY;
const MEMBERSHIP_URL =
  "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/committee-membership-current.yaml";
const LEGISLATORS_URL =
  "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-current.yaml";

// Senate committee code -> app slug + display name, in the order the UI lists them.
const COMMITTEES = [
  ["SSAF", "agriculture", "Agriculture, Nutrition & Forestry"],
  ["SSAP", "appropriations", "Appropriations"],
  ["SSAS", "armed-services", "Armed Services"],
  ["SSBK", "banking", "Banking, Housing & Urban Affairs"],
  ["SSBU", "budget", "Budget"],
  ["SSCM", "commerce", "Commerce, Science & Transportation"],
  ["SSEG", "energy", "Energy & Natural Resources"],
  ["SSEV", "environment", "Environment & Public Works"],
  ["SSFI", "finance", "Finance"],
  ["SSFR", "foreign-relations", "Foreign Relations"],
  ["SSHR", "help", "Health, Education, Labor & Pensions (HELP)"],
  ["SSGA", "homeland-security", "Homeland Security & Governmental Affairs"],
  ["SSJU", "judiciary", "Judiciary"],
  ["SSRA", "rules", "Rules & Administration"],
  ["SSSB", "small-business", "Small Business & Entrepreneurship"],
  ["SLIN", "intelligence", "Select Committee on Intelligence"],
  ["SSVA", "veterans", "Veterans' Affairs"],
];

const STATES = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA",
  Colorado: "CO", Connecticut: "CT", Delaware: "DE", Florida: "FL", Georgia: "GA",
  Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD",
  Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO",
  Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ",
  "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH",
  Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC",
  "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT",
  Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY",
};

// FALLBACK ONLY — prefer fetchCongressNumber() below, which asks the API.
//
// Which Congress is sitting on a given date. The Nth Congress convenes January 3 of year
// 1789 + 2(N-1), so the inverse is N = (startYear - 1789) / 2 + 1, where startYear is the
// odd year it opened. January 1-2 of an odd year still belongs to the OUTGOING Congress
// (the new one is not sworn in until the 3rd), which is what the boundary check handles.
// Day-granularity only: a Congress actually convenes at noon ET on the 3rd, so between
// 00:00 and 17:00 UTC that day this returns the incoming number slightly early. Reachable
// only when /congress/current is down, and the field it feeds is a cosmetic label.
export function currentCongress(date = new Date()) {
  const year = date.getUTCFullYear();
  const beforeJan3 = date.getUTCMonth() === 0 && date.getUTCDate() < 3;
  const startYear = year % 2 === 1 ? (beforeJan3 ? year - 2 : year) : year - 1;
  return (startYear - 1789) / 2 + 1;
}

// The Congress number stamped into meta.json, which the UI header renders.
//
// Taken from the API rather than the system clock ON PURPOSE. The roster comes from
// /member?currentMember=true, so asking the same API which Congress is current keeps the
// label and the roster moving together. A clock-derived number can disagree with the data
// in both directions: on January 4 it would stamp the new Congress even if the member list
// has not rolled over yet, and the API pre-stages terms, so a roster that rolls over
// early would get stamped with the outgoing number.
//
// Falls back to the date if the endpoint is unavailable — a slightly wrong label beats
// failing the whole refresh over a cosmetic field.
async function fetchCongressNumber() {
  try {
    const j = await getJSON(`${API}/congress/current?api_key=${KEY}&format=json`);
    const n = Number(j?.congress?.number);
    if (Number.isInteger(n) && n > 0) return n;
    throw new Error(`unexpected payload: ${JSON.stringify(j?.congress ?? j).slice(0, 80)}`);
  } catch (e) {
    const fallback = currentCongress();
    console.warn(`[fetch-congress] /congress/current unavailable (${e.message}) — falling back to ${fallback} from the date.`);
    annotate(
      "Congress number from date, not API",
      `/congress/current failed (${e.message}); labelled the data ${fallback} using the calendar instead.`
    );
    return fallback;
  }
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url.replace(KEY, "***")}`);
  return r.json();
}

function normPhone(p) {
  const d = (String(p || "").match(/\d/g) || []).join("");
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : "";
}

// API officeAddress is "<building>  <City>, ST ZIP" (building separated by a double
// space). Recompose to the app's "<building>, Washington DC 20510" format.
// NOTE: the separate `zipCode` field is unreliable (sometimes 20515 for Senate
// offices), but the zip embedded in the officeAddress string is correct — use that.
function composeAddress(a) {
  if (!a) return "";
  const office = String(a.officeAddress || "");
  const building = office.split(/\s{2,}/)[0].trim();
  if (!building) return "";
  const city = a.city || "Washington";
  const dist = a.district || "DC";
  const zip = office.match(/(\d{5})(?:-\d{4})?\s*$/)?.[1] || a.zipCode || "";
  return `${building}, ${city} ${dist} ${zip}`.trim();
}

// bioguide -> { class, nextElection } from each senator's current term. Resilient:
// returns {} on failure so applyFallback can restore last-known-good values.
async function fetchClassMap() {
  try {
    const res = await fetch(LEGISLATORS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status} for legislators YAML`);
    const people = yamlLoad(await res.text());
    const map = {};
    for (const p of people) {
      const bio = p.id?.bioguide;
      const term = p.terms?.[p.terms.length - 1];
      if (!bio || term?.type !== "sen") continue;
      // Regular terms end early January, so the seat was last/next contested the prior
      // November (end 2027-01-03 -> 2026). Appointed senators' terms instead end ON their
      // special-election day in November (end 2026-11-03 -> up that same year, 2026).
      const end = String(term.end || "");
      const endYear = Number(end.slice(0, 4));
      const endMonth = Number(end.slice(5, 7));
      const nextElection = endYear ? (endMonth <= 6 ? endYear - 1 : endYear) : null;
      map[bio] = { class: term.class || null, nextElection };
    }
    return map;
  } catch (e) {
    console.warn(`[fetch-congress] class map unavailable: ${e.message}`);
    return {};
  }
}

async function fetchSenators(classMap, congress, prev) {
  const members = [];
  for (let offset = 0; ; offset += 250) {
    // Deliberately NOT /member/congress/{n}: that endpoint cannot return a member who was
    // not in congress {n}, so pinning it meant every senator newly seated in the next
    // Congress went missing on January 3 and the roster guards below aborted the run.
    // /member?currentMember=true means "whoever is serving right now" and needs no bump.
    const j = await getJSON(
      `${API}/member?currentMember=true&limit=250&offset=${offset}&api_key=${KEY}&format=json`
    );
    members.push(...(j.members || []));
    if (!j.pagination?.next) break;
  }
  // terms.item is the member's FULL career history, not just the current term — 45 sitting
  // members have served in both chambers. So `.some(chamber === "Senate")` would really be
  // asking "ever a senator", and a former senator now in the House would be counted as a
  // 101st senator (the guards below only catch the roster SHRINKING, never growing).
  //
  // The premise is that an in-progress term has no endYear. Verified against the live API
  // on 2026-12-31, because this filter is load-bearing — if endYear were populated on a
  // current Senate term, this would select nobody and the n < 90 guard would freeze the
  // refresh: all 100 sitting senators have an open Senate term, and 0 carry an endYear on
  // it. A dual-chamber member shows the pattern plainly (H001082):
  //   [{chamber:"House of Representatives", startYear:2018, endYear:2026},
  //    {chamber:"Senate",                   startYear:2026}]
  // Past terms get closed with endYear; the current one is left open. Senate terms have a
  // known scheduled end, but the API does not record it here.
  const senators = members.filter((m) =>
    (m.terms?.item || []).some((t) => t.chamber === "Senate" && !t.endYear)
  );

  const out = {};
  const failed = [];
  const POOL = 8;
  for (let i = 0; i < senators.length; i += POOL) {
    // allSettled, not all: this is ~100 requests twice a week against an API flaky
    // enough that the workflow already marks the whole step continue-on-error. With
    // Promise.all a single 5xx — or one brand-new bioguide listed before its detail
    // record is published, which is most likely at a turnover — rejects the batch and
    // aborts the entire refresh, senators and committees alike, committing nothing.
    // A rejected member falls back to its previous record so the roster degrades to one
    // stale senator instead of freezing wholesale.
    const settled = await Promise.allSettled(
      senators.slice(i, i + POOL).map(async (s) => {
        const m = (await getJSON(`${API}/member/${s.bioguideId}?api_key=${KEY}&format=json`)).member;
        const last = m.lastName || "";
        // Strip the (regex-escaped) last name off directOrderName to keep any middle
        // initial; fall back to firstName if that didn't strip cleanly (e.g. a suffix).
        const esc = last.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const stripped = String(m.directOrderName || "").replace(new RegExp(`\\s*${esc}\\s*$`), "").trim();
        const first = stripped && stripped !== m.directOrderName ? stripped : m.firstName || stripped;
        const abbr = m.partyHistory?.slice(-1)[0]?.partyAbbreviation || "";
        // A few depiction.imageUrl values are double-prefixed (CDN path + absolute URL); unwrap.
        let imageUrl = m.depiction?.imageUrl || "";
        const nested = imageUrl.lastIndexOf("https://");
        if (nested > 0) imageUrl = imageUrl.slice(nested);
        // Current leadership title, if any (e.g. "Majority Leader"); null for most.
        const leadEntry = Array.isArray(m.leadership)
          ? (m.leadership.find((l) => l.current) || m.leadership.find((l) => l.congress === congress))
          : null;
        const cls = classMap[s.bioguideId] || {};
        return {
          bioguide: s.bioguideId,
          first,
          last,
          party: abbr === "D" || abbr === "R" ? abbr : "I",
          state: STATES[m.state] || m.state || "",
          phone: normPhone(m.addressInformation?.phoneNumber),
          address: composeAddress(m.addressInformation),
          imageUrl,
          website: m.officialWebsiteUrl || "",
          leadership: leadEntry?.type || null,
          class: cls.class ?? null,
          nextElection: cls.nextElection ?? null,
        };
      })
    );
    settled.forEach((res, j) => {
      const id = senators[i + j].bioguideId;
      if (res.status === "fulfilled") { out[res.value.bioguide] = res.value; return; }
      failed.push({ id, reason: res.reason?.message || String(res.reason) });
      // Keep the last-known-good record if we have one. Without it the member is simply
      // absent, which the roster guards then read as a shrinking Senate.
      //
      // leadership is dropped rather than carried over, matching the rule applyFallback
      // documents: null means "no current role" and must never be restored from stale
      // data. Copying the whole record would keep showing "Majority Whip" for someone who
      // stepped down on a run where their detail request happened to fail. Under-claiming
      // a title for one cycle is the safe direction.
      if (prev?.[id]) out[id] = { ...prev[id], leadership: null };
    });
  }

  if (failed.length) {
    for (const f of failed) console.warn(`[fetch-congress] detail fetch failed for ${f.id}: ${f.reason}`);

    const recovered = failed.filter((f) => out[f.id]).length;

    // Tolerating failures individually is right; tolerating ALL of them is not. If every
    // detail request 503s, every record is served from prev, the output is byte-identical,
    // and the script exits 0 — so CI reads the fetch as successful, resets the
    // last-success marker, and data-health reports "healthy" forever while nothing is
    // refreshing. That is the silent freeze this whole branch exists to prevent.
    //
    // The guard counts records SERVED FROM PREV, not raw failures, and the difference
    // matters at exactly the turnover this work targets: a newly seated senator can be in
    // the member list before their detail record is published, and a dozen of those at
    // once would breach a flat failure cap and abort the refresh on the very day it needs
    // to run. A new member has no prev entry, so they do not count here — they are simply
    // absent, which the roster floor below catches loudly and correctly. What this
    // measures is the one shape that fails quietly: a roster mostly rebuilt from cache.
    const LIMIT = Math.max(1, Math.floor(senators.length / 10));
    if (recovered > LIMIT)
      throw new Error(
        `${recovered} of ${senators.length} senators were served from last-known-good after their detail ` +
          `request failed (tolerating at most ${LIMIT}) — treating as an upstream outage rather than ` +
          `committing a roster that is largely stale. First failure: ${failed[0].reason}`
      );

    annotate(
      "Member detail fetches failed",
      `${failed.length} of ${senators.length} member detail requests failed (${recovered} served from ` +
        `last-known-good, ${failed.length - recovered} dropped): ${failed.map((f) => f.id).join(", ")}.`
    );
  }
  return out;
}

async function fetchCommittees() {
  const res = await fetch(MEMBERSHIP_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status} for committee membership YAML`);
  const cm = yamlLoad(await res.text());
  return COMMITTEES.map(([code, id, name]) => {
    const members = cm[code] || [];
    if (!members.length) console.warn(`[fetch-congress] no membership for ${code} (${id})`);
    const side = (which) =>
      members
        .filter((x) => x.party === which)
        .sort((a, b) => (a.rank || 0) - (b.rank || 0))
        .map((x) => x.bioguide);
    return { id, name, majority: side("majority"), minority: side("minority") };
  });
}

// Surface a warning as a GitHub Actions annotation when running in CI, so a degraded-but-
// successful run is visible on the run summary instead of buried in the step log. No-op
// locally. Newlines would break the annotation format, so flatten them.
function annotate(title, message) {
  if (process.env.GITHUB_ACTIONS) console.log(`::warning title=${title}::${String(message).replace(/\s*\n\s*/g, " ")}`);
}

// Keep last-known-good values for any field the API left empty.
function applyFallback(fresh, prev) {
  if (!prev) return fresh;
  for (const rec of Object.values(fresh)) {
    const p = prev[rec.bioguide];
    if (!p) continue;
    // NOTE: `leadership` is intentionally excluded — null means "no current role" and
    // must not be restored from stale data if a senator steps down mid-cycle.
    for (const k of ["first", "last", "party", "state", "phone", "address", "imageUrl", "website", "class", "nextElection"]) {
      if (!rec[k] && p[k]) rec[k] = p[k];
    }
  }
  return fresh;
}

// Guards on the roster itself. Every one throws BEFORE anything is written, so the
// committed data survives a bad fetch. That matters more than it used to: CI commits this
// output back to main, so whatever is written here becomes the new last-known-good and
// there is no recovering the old values on the next run.
function guardRoster(senators, prev) {
  const n = Object.keys(senators).length;
  if (n < 90) throw new Error(`only ${n} senators fetched — aborting to protect committed data`);

  // The only direction that was unguarded. The Senate has exactly 100 seats, so more than
  // 100 records is always wrong — and the open-term filter above can produce it: if the API
  // briefly lists an outgoing and an incoming senator for the same seat during the swearing-in
  // window, both have an open Senate term. Left unguarded that writes 101+, CI commits it as
  // last-known-good, the fetch SUCCEEDS so the tripwire stays green, and the inflated count
  // becomes prevN — so the next correct 100-senator run trips the shrink guard below and
  // wedges the refresh until someone manually dispatches with ALLOW_ROSTER_DROP. Precisely
  // the week this matters, so fail closed instead.
  if (n > 100) {
    const byState = {};
    for (const s of Object.values(senators)) (byState[s.state] ||= []).push(`${s.first} ${s.last}`);
    const doubled = Object.entries(byState).filter(([, v]) => v.length > 2);
    throw new Error(
      `${n} senators fetched but the Senate seats 100 — aborting to protect committed data. ` +
        (doubled.length
          ? `States with more than 2: ${doubled.map(([st, v]) => `${st} (${v.join(", ")})`).join("; ")}.`
          : `No state has more than 2, so this is likely a duplicate or a stale open term.`)
    );
  }

  // A flat floor can't catch losing a handful of records to a truncated pagination
  // response, and applyFallback only restores empty FIELDS — it cannot resurrect a
  // record that's missing entirely. So also require the count not to drop sharply.
  //
  // This compares against the count CI itself commits back, so a GENUINE drop of 4+
  // (an unusual run of vacancies) would otherwise wedge every future run permanently —
  // the baseline can never move down past its own guard. ALLOW_ROSTER_DROP=1 is the
  // escape hatch; the error says so, because whoever hits this will be reading it.
  const prevN = prev ? Object.keys(prev).length : 0;
  if (prevN && n < prevN - 3 && process.env.ALLOW_ROSTER_DROP !== "1")
    throw new Error(
      `senator count fell ${prevN} → ${n} — aborting to protect committed data. ` +
        `If this drop is real (vacancies, not a truncated fetch), re-run with ALLOW_ROSTER_DROP=1 to accept it.`
    );

  // Empty rosters mean the upstream YAML didn't have what we expected (a 200 with a
  // changed schema still parses fine). Distinguish the two shapes of that:
  //   - EVERY committee empty  -> the schema itself broke; abort, protect committed data.
  //   - a few empty            -> more likely a renamed/retired code in COMMITTEES, which
  //                               the pre-existing warn at fetchCommittees() anticipates.
  //                               Aborting the whole run for that would silently freeze
  //                               the senator refresh too, so keep last-known-good for
  //                               just those committees — the same philosophy as
  //                               applyFallback(), which committees otherwise lack.
  return n;
}

// Committees have no applyFallback() of their own, so empty rosters are repaired here.
// An empty roster means the upstream YAML didn't hold what we expected — a 200 with a
// changed schema still parses fine. Two distinct shapes of that:
//   - EVERY committee empty  -> the schema itself broke; abort and protect committed data.
//   - a few empty            -> more likely a renamed/retired code in COMMITTEES, which the
//                               warn in fetchCommittees() already anticipates. Aborting the
//                               whole run for that would silently freeze the senator refresh
//                               too, so keep last-known-good for just those committees.
function repairCommittees(committees, prevCommittees) {
  const empty = committees.filter((c) => !c.majority.length && !c.minority.length);
  if (empty.length === committees.length)
    throw new Error(
      `all ${committees.length} committee rosters came back empty — upstream schema likely changed; aborting to protect committed data`
    );
  if (empty.length && prevCommittees) {
    const prevById = new Map(prevCommittees.map((c) => [c.id, c]));
    for (const c of empty) {
      const p = prevById.get(c.id);
      // Optional-chain every hop: a prior entry missing majority/minority would
      // otherwise throw a TypeError inside the fallback meant to survive that break.
      if (p?.majority?.length || p?.minority?.length) {
        c.majority = p.majority ?? [];
        c.minority = p.minority ?? [];
        // A frozen roster produces byte-identical output forever: nothing to commit, a
        // green job, and a "Last Updated" date that keeps advancing over stale members.
        // console.warn alone would bury that in the log, so raise a real annotation.
        console.warn(`[fetch-congress] ${c.id}: empty upstream roster — kept last-known-good`);
        annotate(`Committee roster frozen`, `${c.id} came back empty upstream; serving last-known-good members. Check whether its code in COMMITTEES was renamed or retired.`);
      } else {
        console.warn(`[fetch-congress] ${c.id}: empty upstream roster and no fallback available`);
        annotate(`Committee roster empty`, `${c.id} came back empty upstream with no last-known-good to fall back on.`);
      }
    }
  }

}

// Symptoms that are NOT failures: each is expected for a few weeks after a new Congress is
// seated and resolves itself. They raise CI annotations so the transition is visible rather
// than silently producing a half-empty dashboard.
function flagTransitionSymptoms(senators, committees, n) {
  // Flag any committee member missing from the senator set (SenatorRow renders null for an
  // unresolved bioguide, so the member silently vanishes from the panel rather than erroring).
  //
  // A FEW unresolved members is ordinary churn. A LOT means the upstream membership YAML is
  // describing a different Senate than the roster does — which is exactly what happens for
  // the first weeks of a new Congress, because congress-legislators only republishes
  // committee-membership-current.yaml once committees re-organize. That window is populated
  // but stale, so the empty-roster fallback above never notices it. Expect this to fire
  // during January after a turnover and then go quiet on its own; it means "transition in
  // progress", not a bug to chase.
  const known = new Set(Object.keys(senators));
  for (const c of committees) {
    const members = [...c.majority, ...c.minority];
    const missing = members.filter((b) => !known.has(b));
    for (const b of missing) console.warn(`[fetch-congress] ${c.id}: member ${b} not in senator set`);
    // Thresholds: 3+ missing OR more than a quarter of a small committee. A proportional
    // gate alone does NOT fire in the case this is for — a turnover replaces roughly 10-13
    // of 100 senators, so a 20-member committee still on the old roster has only 2-3
    // unresolved members, i.e. 10-15%, and a 25% gate would stay silent through exactly the
    // window it was written for. Ordinary churn is 0-1 unresolved (a single resignation),
    // so a floor of 3 separates the two without firing on routine vacancies.
    if (missing.length >= 3 || (members.length && missing.length > members.length / 4))
      annotate(
        "Committee roster may be from a previous Congress",
        `${c.id}: ${missing.length} of ${members.length} members are not in the current senator set. ` +
          `Normal for a few weeks after a new Congress is seated, while congress-legislators ` +
          `catches up on committee assignments.`
      );
  }

  // Congress.gov typically has no addressInformation for a senator for some days after
  // they are seated, and applyFallback cannot help — a new member has no prior record to
  // borrow from. The modal then shows an empty tel: link and a copy button that copies
  // nothing. Not fixable here (the data genuinely does not exist yet), but every other
  // transition symptom raises an annotation, so this one should too.
  const noContact = Object.values(senators).filter((s) => !s.phone || !s.address);
  if (noContact.length)
    annotate(
      "Senators missing contact details",
      `${noContact.length} of ${n} have no phone and/or DC address: ` +
        `${noContact.map((s) => `${s.first} ${s.last} (${s.state})`).join(", ")}. ` +
        `Usual for the first days after a senator is seated, while Congress.gov fills in office details.`
    );

}

async function writeData(senPath, cmPath, senators, committees, congress, n) {
  const lastUpdated = new Date().toISOString().slice(0, 10);
  // Sort by bioguide before writing. JSON.stringify follows insertion order, which here
  // is whatever order the API paginated members in — if that ever shifts, every run would
  // produce a whole-file reorder diff and CI would commit + redeploy on every schedule.
  // Codepoint comparison, not localeCompare — the whole point is byte-stable output, and
  // localeCompare's ordering is locale/ICU-dependent. Moot for [A-Z]\d{6} bioguide ids
  // today, but this makes the determinism an actual guarantee rather than a coincidence.
  const sorted = Object.fromEntries(
    Object.entries(senators).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  );
  await writeFile(senPath, JSON.stringify(sorted, null, 2) + "\n");
  await writeFile(cmPath, JSON.stringify(committees, null, 2) + "\n");
  // `congress` is written alongside the roster it was fetched with, and the UI reads it
  // instead of computing a number in the browser. That matters most when a fetch freezes:
  // the stamp stays pinned to the data on disk, where a clock-derived label would keep
  // advancing and eventually print a Congress the roster does not belong to.
  // See fetchCongressNumber() for why the number comes from the API, not the date.
  await writeFile(
    join(dataDir, "meta.json"),
    JSON.stringify({ lastUpdated, congress }, null, 2) + "\n"
  );
  console.log(`[fetch-congress] wrote ${n} senators, ${committees.length} committees (Congress ${congress}, lastUpdated ${lastUpdated}).`);
}

async function main() {
  if (!KEY) {
    console.warn("[fetch-congress] CONGRESS_API_KEY not set — keeping existing committed data.");
    process.exitCode = 1;
    return;
  }
  await mkdir(dataDir, { recursive: true });
  const senPath = join(dataDir, "senators.json");
  const cmPath = join(dataDir, "committees.json");
  const prev = existsSync(senPath) ? JSON.parse(await readFile(senPath, "utf8")) : null;
  const prevCommittees = existsSync(cmPath) ? JSON.parse(await readFile(cmPath, "utf8")) : null;

  const congress = await fetchCongressNumber();
  const classMap = await fetchClassMap();
  const senators = applyFallback(await fetchSenators(classMap, congress, prev), prev);
  const committees = await fetchCommittees();

  const n = guardRoster(senators, prev);
  repairCommittees(committees, prevCommittees);
  flagTransitionSymptoms(senators, committees, n);
  await writeData(senPath, cmPath, senators, committees, congress, n);
}

// Only run when executed directly (npm run fetch-data), so the helpers above can be
// imported by tests without firing off a few hundred API requests as a side effect.
//
// Node realpath-resolves import.meta.url but NOT process.argv[1], so comparing them with
// plain resolve() silently no-ops whenever the script is reached through a symlink — on
// macOS that includes any path under /tmp. A no-op here is the worst possible failure:
// the step exits 0, CI reads it as a successful fetch, and the staleness tripwire is
// blind to it. realpathSync on argv[1] makes the two comparable; import.meta.main says it
// outright on Node 24.2+ but is undefined before that, hence the fallback.
const selfPath = fileURLToPath(import.meta.url);
function invokedDirectly() {
  // realpathSync throws if argv[1] is not a real path, which at import time would fail
  // module load rather than degrade — so it is guarded. A basename comparison was tried
  // here and removed: any entry file merely NAMED fetch-congress.mjs (a test fixture, a
  // wrapper) would have run main() and its few hundred live API calls.
  try {
    return !!process.argv[1] && realpathSync(process.argv[1]) === selfPath;
  } catch {
    return false;
  }
}
const isMain = import.meta.main ?? invokedDirectly();

if (isMain) {
  main().catch((e) => {
    // Exit non-zero so CI can distinguish "upstream unchanged" from "fetch broke" — the
    // two look identical from the committed files alone. This does NOT break the build:
    // deploy.yml marks this step continue-on-error and reads steps.fetch.outcome, so a
    // failure surfaces as a warning and the build proceeds on committed JSON.
    console.error("[fetch-congress] failed:", e.message);
    process.exitCode = 1;
  });
}
