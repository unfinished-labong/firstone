import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dataDir = path.join(__dirname, "..", "data");
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "booking-sync.db");
export const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT NOT NULL,
    room_key TEXT,
    room_name_guess TEXT,
    guest_name TEXT,
    checkin TEXT,
    checkout TEXT,
    status TEXT NOT NULL DEFAULT 'pending', -- pending | blocked | ignored
    email_subject TEXT,
    detected_at TEXT NOT NULL,
    blocked_at TEXT
  );

  CREATE TABLE IF NOT EXISTS unmatched_emails (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform_guess TEXT,
    from_addr TEXT,
    subject TEXT,
    snippet TEXT,
    received_at TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0
  );
`);

export interface ReservationRow {
  id: number;
  platform: string;
  room_key: string | null;
  room_name_guess: string | null;
  guest_name: string | null;
  checkin: string | null;
  checkout: string | null;
  status: "pending" | "blocked" | "ignored";
  email_subject: string | null;
  detected_at: string;
  blocked_at: string | null;
}

export function insertReservation(row: Omit<ReservationRow, "id" | "status" | "blocked_at">): number {
  const stmt = db.prepare(`
    INSERT INTO reservations (platform, room_key, room_name_guess, guest_name, checkin, checkout, email_subject, detected_at)
    VALUES (@platform, @room_key, @room_name_guess, @guest_name, @checkin, @checkout, @email_subject, @detected_at)
  `);
  const result = stmt.run(row);
  return Number(result.lastInsertRowid);
}

export function listReservations(status?: string): ReservationRow[] {
  if (status) {
    return db.prepare(`SELECT * FROM reservations WHERE status = ? ORDER BY detected_at DESC`).all(status) as ReservationRow[];
  }
  return db.prepare(`SELECT * FROM reservations ORDER BY detected_at DESC`).all() as ReservationRow[];
}

export function markReservation(id: number, status: "blocked" | "ignored") {
  const blockedAt = status === "blocked" ? new Date().toISOString() : null;
  db.prepare(`UPDATE reservations SET status = ?, blocked_at = ? WHERE id = ?`).run(status, blockedAt, id);
}

export function updateReservationRoom(id: number, roomKey: string) {
  db.prepare(`UPDATE reservations SET room_key = ? WHERE id = ?`).run(roomKey, id);
}

export interface UnmatchedEmailRow {
  id: number;
  platform_guess: string | null;
  from_addr: string;
  subject: string;
  snippet: string;
  received_at: string;
  resolved: number;
}

export function insertUnmatchedEmail(row: Omit<UnmatchedEmailRow, "id" | "resolved">): number {
  const stmt = db.prepare(`
    INSERT INTO unmatched_emails (platform_guess, from_addr, subject, snippet, received_at)
    VALUES (@platform_guess, @from_addr, @subject, @snippet, @received_at)
  `);
  const result = stmt.run(row);
  return Number(result.lastInsertRowid);
}

export function listUnmatchedEmails(): UnmatchedEmailRow[] {
  return db.prepare(`SELECT * FROM unmatched_emails WHERE resolved = 0 ORDER BY received_at DESC`).all() as UnmatchedEmailRow[];
}

export function resolveUnmatchedEmail(id: number) {
  db.prepare(`UPDATE unmatched_emails SET resolved = 1 WHERE id = ?`).run(id);
}
