import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { isCloudinaryConfigured, memberPhotoUrl } from "@/lib/cloudinary";
import { formatDateTime } from "@/lib/format";
import { getMember, METHOD_LABELS } from "@/lib/members";
import { updateMember } from "../actions";
import { DeleteMemberButton, RoleButton } from "./MemberActions";
import { MemberForm } from "./MemberForm";

export const metadata: Metadata = { title: "회원 정보" };

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  const admin = await requireAdmin();
  const member = await getMember((await params).id);
  if (!member) notFound();

  const isSelf = admin.id === member.id;
  const photo = member.photo && isCloudinaryConfigured() ? memberPhotoUrl(member.photo, "c_fill,g_face,w_300,h_400") : null;
  const age = member.birthDate ? koreanAge(member.birthDate) : null;

  return (
    <>
      <Link href="/members" className="text-sm text-muted hover:text-ink">
        ← 회원 현황
      </Link>
      <div className="mt-4">
        <PageHeader
          title={member.name}
          actions={
            <p className="text-sm text-muted">
              {[!member.mokjang ? "목장 미배정" : member.mokjang === "모르겠음" ? "목장 모르겠음" : `${member.mokjang} 목장`, member.position === "모르겠음" ? "직분 모르겠음" : member.position, member.role === "admin" && "관리자", age !== null && `만 ${age}세`].filter(Boolean).join(" · ")}
            </p>
          }
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[14rem_1fr]">
        <div>
          <div className="aspect-[3/4] w-full max-w-56 overflow-hidden rounded-2xl border border-line bg-surface">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- 비공개 이미지의 서명 URL 이라 next/image 최적화를 거치지 않습니다
              <img src={photo} alt={`${member.name} 증명사진`} className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center text-sm text-muted">사진 없음</div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <Card title="회원 정보">
            <MemberForm
              action={updateMember.bind(null, member.id)}
              defaults={{
                name: member.name,
                email: member.email ?? "",
                phone: member.phone ?? "",
                birthDate: member.birthDate ?? "",
                gender: member.gender ?? "",
                position: member.position ?? "",
                mokjang: member.mokjang ?? "",
                zonecode: member.address?.zonecode ?? "",
                address: member.address?.address ?? "",
                addressDetail: member.address?.detail ?? "",
              }}
            />
          </Card>

          <Card title="계정">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Item label="로그인 방법">{member.methods.map((x) => METHOD_LABELS[x] ?? x).join(" · ")}</Item>
              <Item label="이메일 인증">{member.emailVerifiedAt ? formatDateTime(member.emailVerifiedAt) : member.email && (member.emailVerified ? "인증" : "미인증")}</Item>
              <Item label="가입일">{formatDateTime(member.createdAt)}</Item>
              <Item label="최근 로그인">{member.lastLoginAt && formatDateTime(member.lastLoginAt)}</Item>
              <Item label="개인정보 동의">{member.privacyAgreedAt && formatDateTime(member.privacyAgreedAt)}</Item>
              <Item label="정보 수정일">{member.updatedAt && formatDateTime(member.updatedAt)}</Item>
            </dl>
          </Card>

          <Card title="등록 차량">
            {member.vehicles?.length ? (
              <ul className="divide-y divide-line">
                {member.vehicles.map((v) => (
                  <li key={v.plate} className="flex items-center gap-4 py-3">
                    <span className="rounded-lg border-2 border-ink px-2.5 py-0.5 font-semibold tracking-wide tabular-nums">
                      {v.plate.replace(/^(.*[가-힣])(\d{4})$/, "$1 $2")}
                    </span>
                    <span className="text-sm text-muted">{[v.model, v.color].filter(Boolean).join(" · ") || "차종 미입력"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">등록된 차량이 없습니다. 회원이 홈페이지 마이페이지에서 등록할 수 있습니다.</p>
            )}
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card title="권한">
              <p className="mb-4 text-sm">
                현재: <strong>{member.role === "admin" ? "관리자" : "일반 회원"}</strong>
              </p>
              <RoleButton id={member.id} name={member.name} isAdmin={member.role === "admin"} isSelf={isSelf} />
            </Card>
            <Card title="탈퇴 처리">
              <p className="mb-4 text-sm text-muted">회원 정보 · 증명사진 삭제, 되돌릴 수 없음</p>
              <DeleteMemberButton id={member.id} name={member.name} isSelf={isSelf} />
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1">{children || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

/** "YYYY-MM-DD" → 만 나이 (한국 시간 기준 오늘) */
function koreanAge(birth: string) {
  const [y, m, d] = birth.split("-").map(Number);
  const [ty, tm, td] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date()).split("-").map(Number);
  if (!y || !m || !d) return null;
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}
