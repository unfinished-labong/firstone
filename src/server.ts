import path from "node:path";
import express from "express";
import { env, loadRoomConfig } from "./config";
import {
  listReservations,
  markReservation,
  updateReservationRoom,
  listUnmatchedEmails,
  resolveUnmatchedEmail,
  insertReservation,
} from "./db";
import { PLATFORM_LABELS, PLATFORM_MANAGE_URLS } from "./types";
import { startImapPolling } from "./email/imapListener";

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/platforms", (_req, res) => {
  res.json({ labels: PLATFORM_LABELS, manageUrls: PLATFORM_MANAGE_URLS });
});

app.get("/api/rooms", (_req, res) => {
  try {
    res.json(loadRoomConfig().rooms);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get("/api/reservations", (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  res.json(listReservations(status));
});

app.post("/api/reservations/:id/block", (req, res) => {
  markReservation(Number(req.params.id), "blocked");
  res.json({ ok: true });
});

app.post("/api/reservations/:id/ignore", (req, res) => {
  markReservation(Number(req.params.id), "ignored");
  res.json({ ok: true });
});

app.post("/api/reservations/:id/room", (req, res) => {
  const { roomKey } = req.body as { roomKey?: string };
  if (!roomKey) {
    res.status(400).json({ error: "roomKey가 필요합니다." });
    return;
  }
  updateReservationRoom(Number(req.params.id), roomKey);
  res.json({ ok: true });
});

app.get("/api/unmatched", (_req, res) => {
  res.json(listUnmatchedEmails());
});

app.post("/api/unmatched/:id/dismiss", (req, res) => {
  resolveUnmatchedEmail(Number(req.params.id));
  res.json({ ok: true });
});

app.post("/api/unmatched/:id/promote", (req, res) => {
  const { platform, roomKey, checkin, checkout } = req.body as {
    platform?: string;
    roomKey?: string;
    checkin?: string;
    checkout?: string;
  };
  if (!platform || !checkin || !checkout) {
    res.status(400).json({ error: "platform, checkin, checkout이 필요합니다." });
    return;
  }
  insertReservation({
    platform,
    room_key: roomKey ?? null,
    room_name_guess: null,
    guest_name: null,
    checkin,
    checkout,
    email_subject: "(수동 등록)",
    detected_at: new Date().toISOString(),
  });
  resolveUnmatchedEmail(Number(req.params.id));
  res.json({ ok: true });
});

app.listen(env.port, () => {
  console.log(`대시보드 서버 실행 중: http://localhost:${env.port}`);
  startImapPolling();
});
