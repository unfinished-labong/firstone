import { addItems } from "./storage.js";

const MENU_ID = "save-comment-selection";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "선택한 텍스트를 댓글 아카이브에 저장",
    contexts: ["selection"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !info.selectionText) return;
  await addItems([
    {
      text: info.selectionText,
      url: tab?.url || info.pageUrl || "",
      title: tab?.title || "",
      method: "manual",
    },
  ]);
  chrome.action.setBadgeText({ text: "✓", tabId: tab?.id });
  setTimeout(() => chrome.action.setBadgeText({ text: "" }), 1500);
});

// Bulk save requested by popup after an auto-scan.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "SAVE_ITEMS") {
    addItems(message.items).then((result) => sendResponse(result));
    return true; // keep the message channel open for the async response
  }
  return false;
});
