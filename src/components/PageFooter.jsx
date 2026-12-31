import meta from "../data/meta.json";
import { formatDate } from "../lib/format";

// The footer every page carries. Only the SOURCE line differs between pages, so that is
// the one prop; the "Last Updated" line and the switchboard number are the same everywhere.
//
// lastUpdated means "the date the data changed", not "the date CI last checked" — the
// workflow deliberately discards its own restamp when nothing changed, so this date sits
// still for weeks and then jumps. See the deploy workflow's detect step.
const FOOTER = {
  borderTop: "1px solid var(--border-gold-faint)",
  padding: "20px 32px",
  textAlign: "center",
  color: "var(--text-faint)",
  fontSize: "11px",
  letterSpacing: "0.05em",
};

export default function PageFooter({ source }) {
  return (
    <footer style={FOOTER}>
      {source}
      <br />
      Last Updated: {formatDate(meta.lastUpdated)} · US Capitol Switchboard: 202-224-3121
    </footer>
  );
}
