"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { deleteImage } from "@/lib/cloudinary";
import { validateMember, type MemberErrors, type MemberValues } from "@/lib/member-validation";
import * as members from "@/lib/members";

/**
 * 회원 관리 Server Action.
 * 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로, 모든 함수가 맨 앞에서 requireAdmin() 을 호출합니다.
 */

export type MemberFormState = { values: MemberValues; errors?: MemberErrors; message?: string; saved?: boolean } | undefined;

function changed(id: string) {
  revalidatePath("/members");
  revalidatePath(`/members/${id}`);
}

export async function updateMember(id: string, _prev: MemberFormState, form: FormData): Promise<MemberFormState> {
  await requireAdmin();
  const { values, errors, ok } = validateMember(form);
  if (!ok) return { values, errors };

  try {
    const r = await members.updateMember(id, values);
    if (!r.found) return { values, message: "회원을 찾을 수 없습니다. 이미 탈퇴했을 수 있습니다." };
    changed(id);
    return { values, saved: true, ...(r.emailChanged && { message: "이메일이 바뀌어 이메일 인증이 해제되었습니다." }) };
  } catch (err) {
    if (err instanceof members.EmailTakenError) return { values, errors: { email: "이미 다른 회원이 쓰는 이메일입니다." } };
    throw err;
  }
}

export async function setRole(id: string, role: "member" | "admin"): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  if (admin.id === id) return { error: "본인의 권한은 바꿀 수 없습니다." };
  try {
    if (!(await members.setRole(id, role))) return { error: "회원을 찾을 수 없습니다." };
  } catch (err) {
    if (err instanceof members.LastAdminError) return { error: "마지막 관리자는 해제할 수 없습니다." };
    throw err;
  }
  changed(id);
  return {};
}

export async function deleteMember(id: string, confirmText: string): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  if (admin.id === id) return { error: "본인은 탈퇴 처리할 수 없습니다." };
  if (confirmText.trim() !== "탈퇴") return { error: "확인 문구가 일치하지 않습니다." };

  let removed;
  try {
    removed = await members.deleteMember(id);
  } catch (err) {
    if (err instanceof members.LastAdminError) return { error: "마지막 관리자는 탈퇴 처리할 수 없습니다." };
    throw err;
  }
  if (removed?.photo) await deleteImage(removed.photo.publicId, { private: true });
  revalidatePath("/members");
  redirect("/members");
}
