import type { Platform, RoomAlias } from "../../types";
import { parseYanolja } from "./yanolja";
import { parseYeogiEottae } from "./yeogieottae";
import { parseNaver } from "./naver";
import { parseAirbnb } from "./airbnb";

/**
 * 발신자 이메일 주소에 이 문자열들 중 하나라도 포함되면 해당 플랫폼으로 판별한다.
 * 실제 발신 주소를 확인하는 대로 여기에 추가/수정하세요.
 */
export const SENDER_DOMAIN_HINTS: Record<Platform, string[]> = {
  yanolja: ["yanolja.com", "yanolja.in"],
  yeogieottae: ["goodchoice.kr"],
  naver: ["booking.naver.com", "naver.com"],
  airbnb: ["airbnb.com", "airbnb.co.kr"],
};

export function detectPlatform(fromAddress: string): Platform | null {
  const from = fromAddress.toLowerCase();
  for (const [platform, hints] of Object.entries(SENDER_DOMAIN_HINTS) as [Platform, string[]][]) {
    if (hints.some((hint) => from.includes(hint))) return platform;
  }
  return null;
}

export function parseByPlatform(platform: Platform, text: string, rooms: RoomAlias[]) {
  switch (platform) {
    case "yanolja":
      return parseYanolja(text, rooms);
    case "yeogieottae":
      return parseYeogiEottae(text, rooms);
    case "naver":
      return parseNaver(text, rooms);
    case "airbnb":
      return parseAirbnb(text, rooms);
  }
}
