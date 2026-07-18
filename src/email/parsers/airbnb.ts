import type { ParsedReservation, RoomAlias } from "../../types";
import { guessCheckinCheckout, guessGuestName, matchRoom } from "./common";

/**
 * 에어비앤비 예약 확인 메일 파서.
 * NOTE: 실제 에어비앤비 예약 메일 샘플로 아직 검증되지 않았습니다.
 * 샘플 메일을 받으면 이 파일의 정규식을 실제 포맷에 맞게 보정해야 합니다.
 */
export function parseAirbnb(text: string, rooms: RoomAlias[]): ParsedReservation {
  const { checkin, checkout } = guessCheckinCheckout(text);
  const { roomKey, roomNameGuess } = matchRoom(text, "airbnb", rooms);
  return {
    platform: "airbnb",
    roomKey,
    roomNameGuess,
    guestName: guessGuestName(text),
    checkin,
    checkout,
  };
}
