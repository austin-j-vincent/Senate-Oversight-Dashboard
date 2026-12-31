// The expanding card shell behind both committee panels and bill rows: bordered card,
// full-width toggle header, rotating chevron, and the shadow/divider that appear when open.
//
// Controlled on purpose — `open` lives with the caller, because the Committees page drives
// it from the URL (jumping in from a senator's card force-opens one panel) while Bills just
// toggles locally.
//
// `buttonStyle` exists because the two callers' header buttons are not quite identical and
// this refactor is meant to leave the DOM alone: the bills header sets fontFamily and a gap
// that the committee header never had.

const panelStyle = (open, scrollMarginTop) => ({
  marginBottom: "10px",
  border: "1px solid var(--border-gold)",
  borderRadius: "6px",
  overflow: "hidden",
  background: "var(--surface-panel)",
  boxShadow: open ? "0 4px 24px var(--shadow-panel)" : "none",
  transition: "box-shadow 0.3s",
  ...(scrollMarginTop ? { scrollMarginTop } : null),
});

const buttonBase = (open) => ({
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "14px 20px",
  background: open ? "var(--surface-panel-head-open)" : "var(--surface-panel-head)",
  border: "none",
  cursor: "pointer",
  textAlign: "left",
  borderBottom: open ? "1px solid var(--border-gold-strong)" : "none",
  transition: "background 0.2s",
});

const CHEVRON = (open) => ({
  color: "var(--gold)",
  fontSize: "18px",
  transform: open ? "rotate(180deg)" : "rotate(0deg)",
  transition: "transform 0.25s",
  lineHeight: 1,
});

export default function CollapsiblePanel({
  id,
  open,
  onToggle,
  header,
  children,
  scrollMarginTop,
  buttonStyle,
  chevronStyle,
}) {
  return (
    <div id={id} style={panelStyle(open, scrollMarginTop)}>
      <button
        className="panel-toggle"
        onClick={onToggle}
        aria-expanded={open}
        style={{ ...buttonBase(open), ...buttonStyle }}
      >
        {header}
        <span aria-hidden="true" style={{ ...CHEVRON(open), ...chevronStyle }}>▾</span>
      </button>
      {open && children}
    </div>
  );
}
