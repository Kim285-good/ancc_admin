import { redirect } from "next/navigation";

/** 첫 화면은 회원 현황입니다. */
export default function AdminHome() {
  redirect("/members");
}
