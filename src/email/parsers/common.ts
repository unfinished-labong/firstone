import type { Platform, RoomAlias } from "../../types";

/** 텍스트에서 YYYY-MM-DD 형태로 정규화 가능한 날짜 토큰들을 순서대로 뽑아낸다. */
export function extractDateTokens(text: string): string[] {
  const pattern = /(20\d{2})[.\-/년]\s?(\d{1,2})[.\-/월]\s?(\d{1,2})\s?일?/g;
  const tokens: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const [, y, m, d] = match;
    tokens.push(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`);
  }
  return tokens;
}

const CHECKIN_KEYWORDS = ["체크인", "입실", "check-in", "checkin", "check in"];
const CHECKOUT_KEYWORDS = ["체크아웃", "퇴실", "check-out", "checkout", "check out"];

/**
 * 체크인/체크아웃 날짜를 최대한 추정한다.
 * 1) 키워드 근처(같은 줄 또는 다음 40자 이내)의 날짜를 우선 사용
 * 2) 못 찾으면 본문 전체에서 날짜 토큰이 정확히 2개면 앞/뒤를 체크인/체크아웃으로 사용
 * 둘 다 실패하면 null 반환 (수동 확인 필요 상태로 넘김)
 */
export function guessCheckinCheckout(text: string): { checkin: string | null; checkout: string | null } {
  const lower = text.toLowerCase();

  const findNear = (keywords: string[]): string | null => {
    for (const kw of keywords) {
      const idx = lower.indexOf(kw.toLowerCase());
      if (idx === -1) continue;
      const window = text.slice(idx, idx + kw.length + 40);
      const tokens = extractDateTokens(window);
      if (tokens.length > 0) return tokens[0];
    }
    return null;
  };

  const checkin = findNear(CHECKIN_KEYWORDS);
  const checkout = findNear(CHECKOUT_KEYWORDS);
  if (checkin && checkout) return { checkin, checkout };

  const allTokens = extractDateTokens(text);
  if (allTokens.length === 2) {
    return { checkin: allTokens[0], checkout: allTokens[1] };
  }
  if (checkin && !checkout && allTokens.length >= 1) {
    // 체크인만 찾았으면, 체크인 이후에 나오는 첫 날짜를 체크아웃 후보로 사용
    const after = allTokens.find((t) => t > checkin);
    return { checkin, checkout: after ?? null };
  }

  return { checkin: checkin ?? null, checkout: checkout ?? null };
}

const GUEST_PATTERNS = [
  /예약자\s*[:：]\s*([^\n\r,]{1,20})/,
  /게스트\s*(?:이름)?\s*[:：]\s*([^\n\r,]{1,20})/,
  /guest\s*(?:name)?\s*[:：]\s*([^\n\r,]{1,20})/i,
  /예약자명\s*[:：]\s*([^\n\r,]{1,20})/,
];

export function guessGuestName(text: string): string | null {
  for (const re of GUEST_PATTERNS) {
    const m = text.match(re);
    if (m) return m[1].trim();
  }
  return null;
}

/**
 * rooms.json 에 등록된 alias 중 이메일 본문에 등장하는 것을 찾아 room_key 를 반환한다.
 * 여러 개가 매칭되면 가장 긴 alias(더 구체적인 표현)를 우선한다.
 */
export function matchRoom(
  text: string,
  platform: Platform,
  rooms: RoomAlias[]
): { roomKey: string | null; roomNameGuess: string | null } {
  let best: { key: string; alias: string } | null = null;
  for (const room of rooms) {
    const aliases = room.aliases[platform] ?? [];
    for (const alias of aliases) {
      if (alias && text.includes(alias)) {
        if (!best || alias.length > best.alias.length) {
          best = { key: room.key, alias };
        }
      }
    }
  }
  if (best) return { roomKey: best.key, roomNameGuess: best.alias };
  return { roomKey: null, roomNameGuess: null };
}
