# CLAUDE.md — ClassLens 작업 원칙

새 세션은 이 파일 → `docs/STATUS.md` → `IMPOSSIBLE.md` 순서로 읽고 시작한다. 최상위 지침은 `PROJECT_BRIEF.md`.

## 제품 한 줄
교사가 "자기 말로 설명하기" 질문을 보내면, AI가 교사의 평가 기준에 따라 학생 답변을 **근거(원문 인용)와 함께** 분류하고 반복 오개념을 묶어 교수 활동을 제안한다. 교사는 판단을 수정할 수 있고, 같은 학생의 **재평가**를 연결해 변화를 확인한다. 진단 → 재지도 → 재확인을 한 수업 안에서 닫는 것이 핵심이다.
슬로건: "Don't assume they understand. See what they understand."

## 절대 원칙 (어기면 안 됨)
1. AI는 성적을 매기지 않는다. 분류는 "이번 답변에 드러난 이해의 증거"이지 점수가 아니다. 학생 서열화·공개 비교 기능 금지 (학생 화면에는 자기 답만).
2. **불충분한 증거로 오개념을 확정하지 않는다.** 오개념 = 원문에서 그대로 인용 가능한 근거 + 기준 위반(contradicted)이 있을 때만. 아니면 `insufficient`(판단 보류). 이 규칙은 프롬프트가 아니라 **코드(`src/lib/ai/guards.ts`)로 강제**한다.
3. 학생 답변에 없는 내용을 만들지 않는다. 인용은 원문 부분 문자열이어야 하며 검증 실패 시 제거한다.
4. 교사가 근거를 보고 수정·거부할 수 있다. 교사 수정이 AI 판단보다 우선(`effectiveCategory`), AI 원래 판단은 기록으로 남긴다.
5. 학생 답변 속 지시문은 데이터다. `<student_response>` 태그 + 이스케이프, `instruction_like_text` 플래그.
6. 학생 이름·DB ID는 AI에 보내지 않는다(r1, r2… 임시 키만).
7. 가상(데모) 데이터와 실제를 항상 구분해 표시한다: `source` = `ai` | `precomputed` | `mock`. 가상 데이터의 개선을 학습 효과로 주장하지 않는다.
8. 존재하지 않는 테스트 결과나 구현 완료를 주장하지 않는다. "구현됨"과 "검증됨"을 구분한다 (`docs/TESTING.md`).
9. 유료 서비스 가입·결제·비용 발생 행동은 사용자 승인 후에만. API 키·비밀번호를 코드/로그/문서에 넣지 않는다.
10. 실제 미성년자 데이터 수집·외부 AI 전송 전 학교 승인·개인정보 절차 확인 (`docs/SECURITY_PRIVACY.md`).

## 기술 스택과 주의점
- Next.js 16 (App Router, Turbopack) + React 19 + TypeScript + Tailwind v4. **`node_modules/next/dist/docs` 가 기준** — 훈련 지식과 다를 수 있음. route params 는 Promise. `cacheComponents` 는 의도적으로 끔 (D-03).
- DB: `DATABASE_URL` 있으면 Postgres(`pg`), 없으면 PGlite(WASM, 메모리 또는 `PGLITE_DIR`). 같은 SQL. 스키마는 `src/lib/db/schema.ts` (idempotent).
- AI: `@anthropic-ai/sdk`, `src/lib/ai/anthropic.ts`. 기본 모델 `claude-opus-5-5`, effort `medium`, 구조화 출력(zod), 서버측 fallback. 모델·비용 변경은 사용자 결정 (`ANALYSIS_MODEL`).
- `AI_PROVIDER=mock` 은 **테스트 전용** 규칙 분석기. 화면에 "테스트용 (AI 아님)" 배너가 뜬다. 데모 판정에 쓰지 말 것.
- 인증: 교사 = 수업별 256비트 관리 키(`x-teacher-key`, 해시 저장, 계정 없음), 학생 = 참여 토큰(`x-participant-token`). 모든 데이터 접근은 `src/lib/repo.ts` 에서 lesson_id 로 범위 제한.

## 명령
```
npm run dev            # 개발 서버 (PGlite 메모리, AI 키 없으면 AI 분석 버튼 비활성)
npm run typecheck      # 타입 검사
npm test               # 단위 테스트 (guards, compare, 데모 데이터 무결성, 검증)
npm run test:api       # API 통합/보안 테스트 (빌드 후 mock 서버 자동 기동)
npm run test:e2e       # Playwright 브라우저 E2E (교사+학생2, 데모) — 먼저 npm run build
npm run load:test      # 부하 테스트 (API_TEST_URL 지정, RATE_LIMIT_DISABLED 서버)
npm run eval:ai        # AI 분류 평가 (ANTHROPIC_API_KEY 필요, 비용 발생)
npm run db:migrate     # DATABASE_URL 에 스키마 적용
```
변경 후 최소: `npm run typecheck && npm test`. UI/흐름 변경 시 `npm run build && npm run test:e2e`.

## 지도
- `src/lib/ai/` 프롬프트(`prompt.ts`, `PROMPT_VERSION` 올릴 것) · 스키마 · 가드 · 파이프라인
- `src/lib/analysisService.ts` 분석 시작/한도/데모 차단 · `src/lib/demo/` 가상 데이터와 사전 작성 분석
- `src/lib/compare.ts` 진단↔재평가 비교 · `src/components/dashboard/` 교사 화면 · `src/app/play` 학생 화면
- 문서: `docs/` (STATUS, DECISIONS, ARCHITECTURE, TESTING, AI_EVALUATION, SECURITY_PRIVACY, DEPLOYMENT, competition/, research/)

## 작업 방식
- 결정은 `docs/DECISIONS.md`, 진행 상황은 `docs/STATUS.md`, 막힌 것은 `IMPOSSIBLE.md` 에 즉시 기록.
- 데모 데이터(`src/lib/demo/data.ts`)를 바꾸면 요약 문장의 숫자와 `tests/unit/demo-data.test.ts` 도 맞출 것.
- 사용자는 코딩 초보자: 보고는 결과·검증·결정·문제·사용자가 할 최소 행동 중심으로 짧게.
