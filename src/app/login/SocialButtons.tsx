import { socialProviders } from "@/auth";
import { socialLogin } from "@/lib/auth/actions";

const styles: Record<string, string> = {
  kakao: "bg-[#FEE500] text-black/85 hover:brightness-95",
  naver: "bg-[#03C75A] text-white hover:brightness-95",
  google: "border border-line bg-white text-ink hover:bg-surface",
};

/** 켜져 있는 소셜 로그인 버튼만 보여줍니다 (서버 컴포넌트) */
export function SocialButtons() {
  const enabled = socialProviders.filter((p) => p.enabled);
  if (enabled.length === 0) return null;

  return (
    <div>
      <div className="my-6 flex items-center gap-4 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />
        또는
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="space-y-3">
        {enabled.map((p) => (
          <form key={p.id} action={socialLogin.bind(null, p.id)}>
            <button type="submit" className={`h-12 w-full rounded-xl text-base font-semibold transition ${styles[p.id]}`}>
              {p.label}
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
