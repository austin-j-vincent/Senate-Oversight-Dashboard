// Style objects shared by more than one component. Module-level constants, so they are
// allocated once at import rather than rebuilt on every render.
//
// These are verbatim extractions — the pages they came from rendered identical inline
// styles, and the goal is that the DOM is unchanged. Anything that varies between callers
// stays at the call site rather than becoming a prop with a default.

export const PAGE_MAIN = {
  maxWidth: "var(--container)",
  margin: "0 auto",
  padding: "14px 16px 40px",
};

export const EMPTY_STATE = {
  textAlign: "center",
  padding: "60px 0",
  color: "var(--text-faint)",
};

export const FILTER_ROW = {
  display: "flex",
  flexWrap: "wrap",
  gap: "8px",
  alignItems: "center",
  marginBottom: "10px",
};

export const FILTER_INPUT = {
  padding: "7px 12px",
  background: "var(--overlay-light)",
  border: "1px solid var(--border-gold-strong)",
  borderRadius: "4px",
  color: "var(--parchment)",
  fontSize: "13px",
  outline: "none",
  flex: "1 1 140px",
  minWidth: "120px",
};

export const FILTER_SELECT = {
  padding: "7px 10px",
  background: "var(--surface-select)",
  border: "1px solid var(--border-gold-strong)",
  borderRadius: "4px",
  color: "var(--parchment)",
  fontSize: "13px",
  cursor: "pointer",
};

export const CLEAR_BUTTON = {
  padding: "7px 10px",
  background: "var(--danger-bg)",
  border: "1px solid var(--danger-border)",
  borderRadius: "4px",
  color: "var(--danger)",
  fontSize: "12px",
  cursor: "pointer",
};

// Visually hidden but still read by screen readers.
export const SR_ONLY = {
  position: "absolute", width: "1px", height: "1px", padding: 0, margin: "-1px",
  overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0,
};

export const MONO = "'Courier Prime', 'Courier New', monospace";
export const SERIF_DISPLAY = "'Playfair Display', 'Times New Roman', serif";
export const SERIF_BODY = "'Libre Baskerville', Georgia, serif";
