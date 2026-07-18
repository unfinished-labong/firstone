export type Platform = "yanolja" | "yeogieottae" | "naver" | "airbnb";

export const PLATFORM_LABELS: Record<Platform, string> = {
  yanolja: "야놀자",
  yeogieottae: "여기어때",
  naver: "네이버예약",
  airbnb: "에어비앤비",
};

// 다른 채널을 막으러 갈 때 열어줄 실제 파트너센터 주소.
// (딥링크가 아니라 관리 화면 진입점입니다 - 로그인 후 직접 날짜를 찾아 막아야 합니다.)
export const PLATFORM_MANAGE_URLS: Record<Platform, string> = {
  yanolja: "https://partner.yanolja.com/",
  yeogieottae: "https://partner.goodchoice.kr/",
  naver: "https://smartplace.naver.com/",
  airbnb: "https://www.airbnb.com/hosting",
};

export interface RoomAlias {
  key: string;
  displayName: string;
  aliases: Partial<Record<Platform, string[]>>;
}

export interface RoomConfig {
  rooms: RoomAlias[];
}

export interface ParsedReservation {
  platform: Platform;
  roomKey: string | null;
  roomNameGuess: string | null;
  guestName: string | null;
  checkin: string | null; // YYYY-MM-DD
  checkout: string | null; // YYYY-MM-DD
}

export interface IncomingEmail {
  platform: Platform | null;
  subject: string;
  from: string;
  text: string;
  html: string | null;
  receivedAt: Date;
}
