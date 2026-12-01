# ancc_admin

열방교회 홈페이지([ancc](https://github.com/Kim285-good/ancc))의 관리자 페이지입니다.
홈페이지와 같은 스택(Next.js 16, React 19, Tailwind CSS 4, MongoDB, NextAuth v5)을 쓰고, **같은 MongoDB 데이터베이스**를 사용합니다.

## 시작하기

```bash
npm install
cp .env.example .env   # MONGODB_URI, AUTH_SECRET 입력
npm run dev            # http://localhost:3001
```

홈페이지(포트 3000)와 동시에 띄울 수 있습니다.

## 관리자 계정

관리자는 별도 계정이 아니라, 홈페이지 `users` 컬렉션에서 `role` 이 `"admin"` 인 회원입니다.

1. 홈페이지에서 **이메일로** 회원가입합니다. (관리자 페이지는 이메일/비밀번호 로그인만 지원)
2. 관리자로 지정합니다.

   ```bash
   npm run admin:grant -- user@example.com            # 지정
   npm run admin:grant -- user@example.com --revoke   # 해제
   ```

권한은 요청마다 DB에서 다시 확인하므로, 해제하면 바로 접근이 막힙니다.

## 구조

| 경로 | 설명 |
| --- | --- |
| `src/app/(admin)/` | 로그인한 관리자만 볼 수 있는 페이지. 새 메뉴는 여기에 추가하고 `layout.tsx` 의 `navItems` 에 등록 |
| `src/app/login/` | 관리자 로그인 |
| `src/auth.ts` | NextAuth 설정 (관리자만 로그인, 홈페이지와 다른 쿠키 이름) |
| `src/lib/auth/require-admin.ts` | 관리자 확인. **데이터를 바꾸는 Server Action 맨 앞에서도 꼭 호출** |
| `src/lib/db/mongodb.ts` | MongoDB 연결 (홈페이지와 동일) |
| `scripts/grant-admin.ts` | 관리자 지정/해제 |
