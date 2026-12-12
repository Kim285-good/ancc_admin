import { MOKJANGS, POSITIONS } from "@/lib/members-shared";

/**
 * 관리자 회원 정보 수정 검증 — 홈페이지(ancc/src/lib/auth/validation.ts)의 회원가입 규칙과 같습니다.
 */

export type MemberValues = {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: string;
  position: string;
  mokjang: string;
  zonecode: string;
  address: string;
  addressDetail: string;
};

export type MemberErrors = Partial<Record<keyof MemberValues, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^01[016789]-?\d{3,4}-?\d{4}$/;
const ZONECODE_RE = /^\d{5}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 01012345678 / 010-1234-5678 → 010-1234-5678 */
function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

function birthDateError(value: string) {
  if (!value) return "생년월일을 입력해 주세요.";
  const date = new Date(`${value}T00:00:00Z`);
  if (!DATE_RE.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return "올바른 날짜를 입력해 주세요.";
  }
  if (value < "1900-01-01" || date.getTime() > Date.now()) return "올바른 생년월일을 입력해 주세요.";
}

export function validateMember(form: FormData) {
  const get = (k: keyof MemberValues) => String(form.get(k) ?? "").trim();
  const values: MemberValues = {
    name: get("name"),
    email: get("email").toLowerCase(),
    phone: get("phone"),
    birthDate: get("birthDate"),
    gender: get("gender"),
    position: get("position"),
    mokjang: get("mokjang"),
    zonecode: get("zonecode"),
    address: get("address"),
    addressDetail: get("addressDetail"),
  };

  const errors: MemberErrors = {};
  if (!values.name) errors.name = "이름을 입력해 주세요.";
  else if (values.name.length > 30) errors.name = "이름은 30자 이내로 입력해 주세요.";

  if (!EMAIL_RE.test(values.email)) errors.email = "올바른 이메일 주소를 입력해 주세요.";

  if (!values.phone) errors.phone = "휴대폰 번호를 입력해 주세요.";
  else if (!PHONE_RE.test(values.phone)) errors.phone = "형식: 010-1234-5678";
  else values.phone = formatPhone(values.phone);

  if (!ZONECODE_RE.test(values.zonecode)) errors.zonecode = "우편번호 5자리";
  if (!values.address) errors.address = "주소를 입력해 주세요.";
  else if (values.address.length > 200) errors.address = "주소는 200자 이내로 입력해 주세요.";
  if (values.addressDetail.length > 100) errors.addressDetail = "세부 주소는 100자 이내로 입력해 주세요.";

  const birth = birthDateError(values.birthDate);
  if (birth) errors.birthDate = birth;

  if (values.gender !== "male" && values.gender !== "female") errors.gender = "성별을 선택해 주세요.";
  if (!(POSITIONS as readonly string[]).includes(values.position)) errors.position = "직분을 선택해 주세요.";
  if (!(MOKJANGS as readonly string[]).includes(values.mokjang)) errors.mokjang = "소속 목장을 선택해 주세요.";

  return { values, errors, ok: Object.keys(errors).length === 0 };
}
