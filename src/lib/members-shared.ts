/** 회원 관련 선택지 (클라이언트·서버 공통) */

/** 직분 목록 — ancc/src/lib/auth/profile.ts 의 POSITIONS 와 맞춰 두세요. */
export const POSITIONS = ["성도", "서리집사", "안수집사", "권사", "장로", "전도사", "목사", "모르겠음"] as const;

/** 목장 목록 — ancc/src/lib/auth/profile.ts 의 MOKJANGS 와 맞춰 두세요. 모든 회원은 한 목장에 소속됩니다. (가입할 때 잘 몰랐던 회원은 '모르겠음') */
export const MOKJANGS = ["태국", "일본", "중동", "남미", "아프리카", "필리핀", "E.U.", "모르겠음"] as const;

export const GENDER_LABELS: Record<string, string> = { male: "남", female: "여" };

export const METHOD_LABELS: Record<string, string> = {
  email: "이메일",
  kakao: "카카오",
  naver: "네이버",
  google: "구글",
};
