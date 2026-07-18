import type { ParsedReservation, RoomAlias } from "../../types";
import { guessCheckinCheckout, guessGuestName, matchRoom } from "./common";

/**
 * 여기어때 예약 확인 메일 파서.
 * NOTE: 실제 여기어때 예약 메일 샘플로 아직 검증되지 않았습니다.
 * 샘플 메일을 받으면 이 파일의 정규식을 실제 포맷에 맞게 보정해야 합니다.
 */
export function parseYeogiEottae(text: string, rooms: RoomAlias[]): ParsedReservation {
  const { checkin, checkout } = guessCheckinCheckout(text);
  const { roomKey, roomNameGuess } = matchRoom(text, "yeogieottae", rooms);
  return {
    platform: "yeogieottae",
    roomKey,
    roomNameGuess,
    guestName: guessGuestName(text),
    checkin,
    checkout,
  };
}
