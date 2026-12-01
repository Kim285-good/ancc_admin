/** 회원 관련 선택지 (클라이언트·서버 공통) */

/** 직분 목록 — ancc/src/lib/auth/profile.ts 의 POSITIONS 와 맞춰 두세요. */
export const POSITIONS = ["성도", "서리집사", "안수집사", "권사", "장로", "전도사", "목사"] as const;

export const GENDER_LABELS: Record<string, string> = { male: "남", female: "여" };

export const METHOD_LABELS: Record<string, string> = {
  email: "이메일",
  kakao: "카카오",
  naver: "네이버",
  google: "구글",
};
