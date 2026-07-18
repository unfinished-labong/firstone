import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { env, loadRoomConfig } from "../config";
import { db, insertReservation, insertUnmatchedEmail } from "../db";
import { detectPlatform, parseByPlatform } from "./parsers";
import { sendTelegramMessage } from "../notify/telegram";
import { PLATFORM_LABELS, PLATFORM_MANAGE_URLS, type Platform } from "../types";

const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5분마다 확인

db.exec(`
  CREATE TABLE IF NOT EXISTS imap_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

function getLastUid(): number | null {
  const row = db.prepare(`SELECT value FROM imap_state WHERE key = 'last_uid'`).get() as
    | { value: string }
    | undefined;
  return row ? Number(row.value) : null;
}

function setLastUid(uid: number) {
  db.prepare(
    `INSERT INTO imap_state (key, value) VALUES ('last_uid', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(String(uid));
}

async function notifyNewReservation(platform: Platform, checkin: string | null, checkout: string | null, roomNameGuess: string | null) {
  const others = (Object.keys(PLATFORM_LABELS) as Platform[]).filter((p) => p !== platform);
  const lines = [
    `🔔 <b>${PLATFORM_LABELS[platform]}</b>에 새 예약이 들어왔습니다.`,
    roomNameGuess ? `객실: ${roomNameGuess}` : `객실: (자동 인식 실패 - 대시보드에서 확인해주세요)`,
    checkin && checkout ? `기간: ${checkin} ~ ${checkout}` : `기간: (자동 인식 실패 - 대시보드에서 확인해주세요)`,
    ``,
    `아래 사이트에서 같은 날짜를 막아주세요:`,
    ...others.map((p) => `- ${PLATFORM_LABELS[p]}: ${PLATFORM_MANAGE_URLS[p]}`),
  ];
  await sendTelegramMessage(lines.join("\n"));
}

async function processOneCycle() {
  const client = new ImapFlow({
    host: env.imapHost,
    port: env.imapPort,
    secure: true,
    auth: { user: env.imapUser, pass: env.imapPassword },
    logger: false,
  });

  await client.connect();
  try {
    const lock = await client.getMailboxLock("INBOX");
    try {
      const status = await client.status("INBOX", { uidNext: true });
      const currentMaxUid = (status.uidNext ?? 1) - 1;

      let lastUid = getLastUid();
      if (lastUid === null) {
        // 최초 실행: 과거 메일을 한꺼번에 처리하지 않도록 지금 시점부터 감시 시작
        setLastUid(currentMaxUid);
        return;
      }
      if (currentMaxUid <= lastUid) return;

      const rooms = loadRoomConfig().rooms;
      const searchResult = await client.search({ uid: `${lastUid + 1}:${currentMaxUid}` }, { uid: true });
      const uids = Array.isArray(searchResult) ? searchResult : [];

      for (const uid of uids) {
        const raw = await client.download(String(uid), undefined, { uid: true });
        const parsedMail = await simpleParser(raw.content);
        const fromAddress = parsedMail.from?.value?.[0]?.address ?? "";
        const subject = parsedMail.subject ?? "";
        const text = parsedMail.text ?? parsedMail.html?.toString() ?? "";
        const receivedAt = (parsedMail.date ?? new Date()).toISOString();

        const platform = detectPlatform(fromAddress);

        if (!platform) {
          insertUnmatchedEmail({
            platform_guess: null,
            from_addr: fromAddress,
            subject,
            snippet: text.slice(0, 300),
            received_at: receivedAt,
          });
          continue;
        }

        const parsed = parseByPlatform(platform, text, rooms);

        if (!parsed.checkin || !parsed.checkout) {
          insertUnmatchedEmail({
            platform_guess: platform,
            from_addr: fromAddress,
            subject,
            snippet: text.slice(0, 300),
            received_at: receivedAt,
          });
          continue;
        }

        insertReservation({
          platform: parsed.platform,
          room_key: parsed.roomKey,
          room_name_guess: parsed.roomNameGuess,
          guest_name: parsed.guestName,
          checkin: parsed.checkin,
          checkout: parsed.checkout,
          email_subject: subject,
          detected_at: receivedAt,
        });

        await notifyNewReservation(platform, parsed.checkin, parsed.checkout, parsed.roomNameGuess);
      }

      setLastUid(currentMaxUid);
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => undefined);
  }
}

export function startImapPolling() {
  const loop = async () => {
    try {
      await processOneCycle();
    } catch (err) {
      console.error("메일 확인 중 오류:", err);
    } finally {
      setTimeout(loop, POLL_INTERVAL_MS);
    }
  };
  loop();
}
