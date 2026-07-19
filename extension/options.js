import { getAllItems, setAllItems, deleteItem, clearAll, searchItems, hostnameOf } from "./storage.js";
import { escapeHtml, highlight, formatDate, truncateAround } from "./text-utils.js";

const searchInput = document.getElementById("search-input");
const resultBody = document.getElementById("result-body");
const resultCount = document.getElementById("result-count");
const emptyState = document.getElementById("empty-state");
const exportBtn = document.getElementById("export-btn");
const importInput = document.getElementById("import-input");
const clearBtn = document.getElementById("clear-btn");

let allItems = [];

function render() {
  const query = searchInput.value;
  const filtered = searchItems(allItems, query);
  resultCount.textContent = `${filtered.length}건 / 전체 ${allItems.length}건`;
  resultBody.innerHTML = "";
  emptyState.hidden = allItems.length > 0;

  for (const item of filtered) {
    const tr = document.createElement("tr");
    const snippet = truncateAround(item.text, query, 400);
    tr.innerHTML = `
      <td class="col-source">${escapeHtml(item.source || hostnameOf(item.url))}</td>
      <td class="col-text">${highlight(snippet, query)}</td>
      <td class="col-date">${formatDate(item.savedAt)}</td>
      <td class="col-actions">
        <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">원문</a>
        <button data-id="${item.id}" class="delete-btn">삭제</button>
      </td>
    `;
    resultBody.appendChild(tr);
  }

  resultBody.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      allItems = await deleteItem(btn.dataset.id);
      render();
    });
  });
}

async function refresh() {
  allItems = await getAllItems();
  render();
}

searchInput.addEventListener("input", render);

exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(allItems, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `comment-archive-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

importInput.addEventListener("change", async () => {
  const file = importInput.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error("invalid format");
    const existingKeys = new Set(allItems.map((i) => `${i.url}::${i.text}`));
    const merged = [...allItems];
    let addedCount = 0;
    for (const raw of parsed) {
      if (!raw?.text) continue;
      const key = `${raw.url || ""}::${raw.text}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      addedCount += 1;
      merged.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: raw.text,
        url: raw.url || "",
        title: raw.title || "",
        source: raw.source || hostnameOf(raw.url || ""),
        savedAt: raw.savedAt || Date.now(),
        method: raw.method || "import",
      });
    }
    await setAllItems(merged);
    await refresh();
    alert(`${addedCount}건을 새로 가져왔습니다. (총 ${merged.length}건)`);
  } catch (err) {
    alert("가져오기에 실패했습니다. 올바른 JSON 파일인지 확인해주세요.");
  } finally {
    importInput.value = "";
  }
});

clearBtn.addEventListener("click", async () => {
  if (!confirm("저장된 댓글을 모두 삭제할까요? 이 작업은 되돌릴 수 없습니다.")) return;
  await clearAll();
  await refresh();
});

refresh();
