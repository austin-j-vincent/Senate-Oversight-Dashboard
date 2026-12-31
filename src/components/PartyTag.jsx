import { partyColor, partyLabel } from "../lib/senators";

// The "R-TN" pill. Appeared three times with the same style block; the Roster and
// Committees rows additionally pin flexShrink so the pill never squeezes inside their
// flex rows, which the modal does not need — hence the style passthrough rather than
// baking it in. Keys are ordered to match what the pages rendered before, so the
// serialized inline style is unchanged.
export default function PartyTag({ party, state, style }) {
  return (
    <span style={{
      display: "inline-block",
      padding: "2px 7px",
      borderRadius: "3px",
      fontSize: "11px",
      fontWeight: "700",
      letterSpacing: "0.04em",
      background: partyColor(party),
      color: "var(--cream)",
      whiteSpace: "nowrap",
      ...style,
    }}>{partyLabel(party, state)}</span>
  );
}
