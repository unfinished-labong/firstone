import { env } from "../config";

export async function sendTelegramMessage(text: string): Promise<void> {
  if (!env.telegramBotToken || !env.telegramChatId) return;

  const url = `https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.telegramChatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      console.error("텔레그램 알림 전송 실패:", await res.text());
    }
  } catch (err) {
    console.error("텔레그램 알림 전송 중 오류:", err);
  }
}
