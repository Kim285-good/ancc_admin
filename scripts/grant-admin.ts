/**
 * 홈페이지(ancc)에 가입된 회원에게 관리자 권한을 주거나 거둡니다.
 * 관리자 페이지에는 이메일/비밀번호 또는 홈페이지에서 연결한 소셜 계정(카카오 등)으로 로그인합니다.
 *
 *   npm run admin:grant -- user@example.com            # 관리자로 지정
 *   npm run admin:grant -- user@example.com --revoke   # 관리자 해제
 */
import { MongoClient } from "mongodb";

const args = process.argv.slice(2);
const revoke = args.includes("--revoke");
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();

if (!email) {
  console.error("사용법: npm run admin:grant -- <이메일> [--revoke]");
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI 가 없습니다. .env 파일을 확인하세요.");
  process.exit(1);
}

const client = new MongoClient(uri);

try {
  await client.connect();
  const users = client.db(process.env.MONGODB_DB || "ancc").collection("users");
  const user = await users.findOne({ email });

  if (!user) {
    console.error(`✗ ${email} 회원이 없습니다. 먼저 홈페이지에서 회원가입하세요.`);
    process.exitCode = 1;
  } else {
    const role = revoke ? "member" : "admin";
    await users.updateOne({ _id: user._id }, { $set: { role } });
    console.log(`✓ ${user.name} (${email}) → ${role}`);
    if (!revoke) {
      const ways = [
        ...(user.passwordHash ? ["이메일/비밀번호"] : []),
        ...((user.accounts ?? []) as { provider: string }[]).map((a) => a.provider),
      ];
      console.log(`  관리자 페이지 로그인 방법: ${ways.join(", ") || "(없음)"}`);
    }
  }
} finally {
  await client.close();
}
