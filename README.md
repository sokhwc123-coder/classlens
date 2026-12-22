# ClassLens

**Don't assume they understand. See what they understand.**

> **바로 체험하기 (가상 데이터, 설치·가입 없음):**
> - **쓰기 발자국 (WriteTrail)**: https://sokhwc123-coder.github.io/classlens/writetrail/ — AI 시대 고1 영어 쓰기 수행평가. 과정 기록·재생, AI 활용 내역 자동 작성, 확인할 지점과 구술 확인 질문. 설명: `docs/competition/writetrail-explained.md`
> - **ClassLens**: https://sokhwc123-coder.github.io/classlens/ — 학생·답변·분석은 모두 가상 데이터입니다.

학생이 자기 말로 쓴 설명을 교사의 평가 기준으로 분석해 **원문 근거와 함께** 이해 상태(개념 이해 / 부분 이해 / 오개념 의심 / 판단 보류)를 보여 주고, 반복되는 오해에 맞는 교수 활동을 제안하며, 재평가로 같은 학생의 변화를 확인하는 형성평가 도구입니다. 점수를 매기지 않고, 교사가 최종 판단합니다.

- 학생: 가입 없이 QR/6자리 코드 + 별명으로 참여
- 교사: 계정 없이 수업별 관리 키
- 데모: `/demo` (가상 데이터, 사전 작성 분석 — 화면에 명시)

## 빠른 시작
```bash
npm install
npm run dev        # http://localhost:3000 (DB 설치 불필요: 내장 PGlite)
```
AI 분석을 쓰려면 `.env.local` 에 `ANTHROPIC_API_KEY=...` (비용 발생). 배포는 `docs/DEPLOYMENT.md`.

## 테스트
```bash
npm run typecheck && npm test      # 단위
npm run test:api                    # API·보안 (빌드 필요 시 자동)
npm run build && npm run test:e2e   # 브라우저 E2E
```
결과와 검증 범위: `docs/TESTING.md`

## 문서
| 문서 | 내용 |
|---|---|
| `PROJECT_BRIEF.md` | 최상위 프로젝트 지침 |
| `CLAUDE.md` | 개발 원칙 |
| `docs/STATUS.md` | 진행 상황·남은 일 |
| `IMPOSSIBLE.md` | 해결하지 못한 문제 |
| `docs/DECISIONS.md` · `docs/ARCHITECTURE.md` | 의사결정 · 구조 |
| `docs/AI_EVALUATION.md` · `docs/SECURITY_PRIVACY.md` · `docs/DEPLOYMENT.md` | AI 평가 · 개인정보 · 배포 |
| `docs/competition/` | 수업 적용 설계서, 3분 영상 대본, 사용 안내 |
| `docs/research/` | 경쟁 분석, 교육학 근거·인터뷰 가이드, 현재완료 오개념 분류 |
