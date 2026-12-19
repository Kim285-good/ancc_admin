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

1. 홈페이지에서 회원가입합니다. (이메일 또는 카카오·네이버·구글)
2. 관리자로 지정합니다.

   ```bash
   npm run admin:grant -- user@example.com            # 지정
   npm run admin:grant -- user@example.com --revoke   # 해제
   ```

소셜 계정으로 로그인하려면 `.env` 에 홈페이지와 **같은** 앱 키(`AUTH_KAKAO_ID` 등)를 넣고,
각 개발자 콘솔에 관리자 페이지의 Redirect URI(`http://localhost:3001/api/auth/callback/kakao` 등)를 추가로 등록해야 합니다.
관리자 페이지에서는 회원을 새로 만들지 않으므로, 홈페이지에 연결된 계정만 로그인할 수 있습니다.

권한은 요청마다 DB에서 다시 확인하므로, 해제하면 바로 접근이 막힙니다.

## 방문 통계

`/analytics` 화면은 홈페이지(ancc)의 Google Analytics 4 데이터를 읽어 보여줍니다.

1. [Google Analytics](https://analytics.google.com)에서 GA4 속성과 웹 데이터 스트림을 만듭니다. (보고 시간대: 대한민국)
2. 측정 ID(`G-...`)를 홈페이지 배포 환경의 `NEXT_PUBLIC_GA_MEASUREMENT_ID` 에 넣고 다시 배포합니다.
3. [Google Cloud](https://console.cloud.google.com)에서 **Google Analytics Data API** 를 켜고, 서비스 계정과 JSON 키를 만듭니다.
4. GA 관리 → 속성 액세스 관리에서 서비스 계정 이메일을 **뷰어**로 추가합니다.
5. 관리자 `.env` 에 `GA_PROPERTY_ID`(숫자), `GA_CLIENT_EMAIL`, `GA_PRIVATE_KEY` 를 넣습니다.

GA 보고서는 집계에 하루 이틀 걸릴 수 있으며, 화면에는 어제까지의 통계가 나옵니다.

## 구조

| 경로 | 설명 |
| --- | --- |
| `src/app/(admin)/` | 로그인한 관리자만 볼 수 있는 페이지. 새 메뉴는 여기에 추가하고 `layout.tsx` 의 `navItems` 에 등록 |
| `src/app/login/` | 관리자 로그인 |
| `src/auth.ts` | NextAuth 설정 (관리자만 로그인, 이메일·소셜, 홈페이지와 다른 쿠키 이름) |
| `src/lib/auth/require-admin.ts` | 관리자 확인. **데이터를 바꾸는 Server Action 맨 앞에서도 꼭 호출** |
| `src/lib/db/mongodb.ts` | MongoDB 연결 (홈페이지와 동일) |
| `scripts/grant-admin.ts` | 관리자 지정/해제 |
