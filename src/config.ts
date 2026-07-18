import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import type { RoomConfig } from "./types";

dotenv.config();

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`환경변수 ${name} 가 .env 에 설정되어 있지 않습니다.`);
  return v;
}

export const env = {
  imapHost: required("IMAP_HOST"),
  imapPort: Number(process.env.IMAP_PORT ?? 993),
  imapUser: required("IMAP_USER"),
  imapPassword: required("IMAP_PASSWORD"),
  port: Number(process.env.PORT ?? 3000),
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || null,
  telegramChatId: process.env.TELEGRAM_CHAT_ID || null,
};

const roomsPath = path.join(__dirname, "..", "config", "rooms.json");

export function loadRoomConfig(): RoomConfig {
  if (!fs.existsSync(roomsPath)) {
    throw new Error(
      "config/rooms.json 이 없습니다. config/rooms.example.json 을 복사해서 config/rooms.json 으로 만들고 객실 정보를 채워주세요."
    );
  }
  return JSON.parse(fs.readFileSync(roomsPath, "utf-8"));
}
