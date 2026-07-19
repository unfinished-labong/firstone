function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function highlight(text, query) {
  const escaped = escapeHtml(text);
  const tokens = query.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return escaped;
  const pattern = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  if (!pattern) return escaped;
  const re = new RegExp(`(${pattern})`, "gi");
  return escaped.replace(re, "<mark>$1</mark>");
}

function formatDate(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function truncateAround(text, query, maxLen = 220) {
  const tokens = query.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || text.length <= maxLen) return text;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(tokens[0].toLowerCase());
  if (idx === -1) return text.slice(0, maxLen) + "…";
  const start = Math.max(0, idx - 60);
  const end = Math.min(text.length, idx + 160);
  return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
}

export { escapeHtml, highlight, formatDate, truncateAround };
