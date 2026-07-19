const STORAGE_KEY = "archive_items";

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function hostnameOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

async function getAllItems() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return data[STORAGE_KEY] || [];
}

async function setAllItems(items) {
  await chrome.storage.local.set({ [STORAGE_KEY]: items });
}

// Dedupe key: same page + same text should not be stored twice.
function dedupeKey(item) {
  return `${item.url}::${item.text}`;
}

async function addItems(newItems) {
  const existing = await getAllItems();
  const seen = new Set(existing.map(dedupeKey));
  const toAdd = [];
  for (const raw of newItems) {
    const text = (raw.text || "").trim();
    if (!text) continue;
    const item = {
      id: makeId(),
      text,
      url: raw.url || "",
      title: raw.title || "",
      source: raw.source || hostnameOf(raw.url || ""),
      savedAt: Date.now(),
      method: raw.method || "manual",
    };
    const key = dedupeKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    toAdd.push(item);
  }
  if (toAdd.length === 0) return { added: 0, items: existing };
  const merged = [...toAdd, ...existing];
  await setAllItems(merged);
  return { added: toAdd.length, items: merged };
}

async function deleteItem(id) {
  const existing = await getAllItems();
  const filtered = existing.filter((item) => item.id !== id);
  await setAllItems(filtered);
  return filtered;
}

async function clearAll() {
  await setAllItems([]);
}

function searchItems(items, query) {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return items;
  return items.filter((item) => {
    const haystack = `${item.text} ${item.title}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export { getAllItems, setAllItems, addItems, deleteItem, clearAll, searchItems, hostnameOf };
