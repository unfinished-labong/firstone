import { getAllItems, deleteItem, searchItems, hostnameOf } from "./storage.js";
import { escapeHtml, highlight, formatDate, truncateAround } from "./text-utils.js";

const searchInput = document.getElementById("search-input");
const resultList = document.getElementById("result-list");
const resultCount = document.getElementById("result-count");
const emptyState = document.getElementById("empty-state");
const statusLine = document.getElementById("status-line");
const scanBtn = document.getElementById("scan-btn");

let allItems = [];

function render() {
  const query = searchInput.value;
  const filtered = searchItems(allItems, query);
  resultCount.textContent = `${filtered.length}건`;
  resultList.innerHTML = "";
  emptyState.hidden = allItems.length > 0;

  for (const item of filtered.slice(0, 100)) {
    const li = document.createElement("li");
    li.className = "result-item";
    const snippet = truncateAround(item.text, query);
    li.innerHTML = `
      <div class="result-meta">
        <span class="result-source">${escapeHtml(item.source || hostnameOf(item.url))}</span>
        <span class="result-date">${formatDate(item.savedAt)}</span>
      </div>
      <div class="result-text">${highlight(snippet, query)}</div>
      <div class="result-actions">
        <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">원문 열기</a>
        <button data-id="${item.id}" class="delete-btn">삭제</button>
      </div>
    `;
    resultList.appendChild(li);
  }

  resultList.querySelectorAll(".delete-btn").forEach((btn) => {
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

// Injected into the page; must be self-contained (no closures over outer scope).
function scanForComments() {
  const BLACKLIST = new Set([
    "답글", "답글쓰기", "삭제", "수정", "신고", "신고하기", "더보기",
    "공감", "비공감", "좋아요", "취소", "등록", "댓글쓰기", "댓글 등록",
  ]);

  function collectRoot(root, out, seenNodes) {
    const candidates = Array.from(
      root.querySelectorAll('[class*="comment" i], [id*="comment" i]')
    );
    for (const el of candidates) {
      const hasMatchingDescendant = candidates.some(
        (other) => other !== el && el.contains(other)
      );
      if (hasMatchingDescendant) continue;
      if (seenNodes.has(el)) continue;
      seenNodes.add(el);
      const text = (el.innerText || "").trim().replace(/\n{2,}/g, "\n");
      if (text.length < 8 || text.length > 3000) continue;
      if (BLACKLIST.has(text)) continue;
      out.push(text);
    }
    const iframes = root.querySelectorAll("iframe");
    for (const frame of iframes) {
      try {
        const innerDoc = frame.contentDocument;
        if (innerDoc) collectRoot(innerDoc, out, seenNodes);
      } catch {
        // cross-origin iframe, skip
      }
    }
  }

  const results = [];
  collectRoot(document, results, new Set());
  const deduped = Array.from(new Set(results));
  return deduped.slice(0, 300);
}

scanBtn.addEventListener("click", async () => {
  scanBtn.disabled = true;
  statusLine.hidden = false;
  statusLine.textContent = "현재 탭에서 댓글을 찾는 중…";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("no-active-tab");
    const [{ result: texts }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: false },
      func: scanForComments,
    });

    if (!texts || texts.length === 0) {
      statusLine.textContent = "댓글로 보이는 텍스트를 찾지 못했습니다. 텍스트를 직접 드래그해서 우클릭 저장을 이용해보세요.";
      return;
    }

    const items = texts.map((text) => ({
      text,
      url: tab.url,
      title: tab.title || "",
      method: "auto",
    }));

    const response = await chrome.runtime.sendMessage({ type: "SAVE_ITEMS", items });
    statusLine.textContent = `새로 ${response?.added ?? 0}건 저장했습니다. (총 후보 ${texts.length}건)`;
    await refresh();
  } catch (err) {
    statusLine.textContent = "자동 수집에 실패했습니다. 이 페이지에서는 지원되지 않을 수 있습니다.";
  } finally {
    scanBtn.disabled = false;
  }
});

refresh();
