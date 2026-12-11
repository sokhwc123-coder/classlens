# DEPLOYMENT — 무료 플랜 배포 가이드 (코딩 초보자용)

목표 구성: **GitHub(코드) + Vercel Hobby(웹, 무료) + Neon 또는 Supabase(Postgres, 무료) + Anthropic API(종량제, 선택)**
AI 키 없이도 배포 가능: 그 경우 데모(사전 작성 분석)와 응답 수집은 동작하고 "AI 분석" 버튼만 비활성화됨.

## 0. 비용
| 서비스 | 플랜 | 비용 |
|---|---|---|
| Vercel | Hobby | 무료 (비상업 용도 조건 — 약관 확인) |
| Neon / Supabase | Free | 무료 (용량 제한 내) |
| Anthropic API | 종량제 | 30명 분석 1회 약 $0.3~1 추정(Opus 5.5). 한도: 수업당 20회, 일 150회 (환경 변수로 조정). **사용 전 승인 필요** |

## 1. GitHub에 코드 올리기
GitHub 계정에서 빈 비공개 저장소를 만든 뒤 Claude에게 저장소 주소를 알려 주면 푸시해 준다.

## 2. 데이터베이스 (Neon 권장: 인증서 설정이 필요 없음)
1. neon.tech 가입 → 프로젝트 생성(지역: 가까운 곳, 예: Singapore/Tokyo)
2. 연결 문자열(`postgresql://...sslmode=require`) 복사 — 이것이 `DATABASE_URL` (비밀번호 포함, 공유 금지)
3. Supabase를 쓰면: Project Settings → Database 에서 연결 문자열과 CA 인증서를 받아 `DATABASE_CA_CERT` 에 PEM 내용을 넣는다.

## 3. Vercel
1. vercel.com 에서 GitHub로 로그인 → Add New Project → 저장소 선택 → Framework: Next.js(자동)
2. Environment Variables 입력:

| 이름 | 값 | 필수 |
|---|---|---|
| `DATABASE_URL` | 2단계 연결 문자열 | ✅ |
| `ANTHROPIC_API_KEY` | Anthropic Console 키 | AI 분석 쓸 때 |
| `TEACHER_ACCESS_CODE` | 교사용 접근 코드(아무 문구) — 모르는 사람이 수업을 만들어 비용을 쓰지 못하게 | 공개 운영 시 권장 |
| `ANALYSIS_MODEL` | 기본 `claude-opus-5-5` | 선택 |
| `ANALYSIS_EFFORT` | 기본 `medium` | 선택 |
| `AI_RUNS_PER_LESSON` / `AI_RUNS_PER_DAY` | 기본 20 / 150 | 선택 |
| `DEMO_ALLOW_AI` | `true` 면 데모에서도 실제 AI (비용) | 선택 |
| `DEMO_RETENTION_HOURS` / `LESSON_RETENTION_DAYS` | 기본 24 / 30 | 선택 |
| `DATABASE_CA_CERT` | Supabase CA (PEM) | Supabase만 |

**절대 넣지 말 것**: `AI_PROVIDER=mock`, `RATE_LIMIT_DISABLED` (테스트 전용).

3. Deploy → 완료 후 `https://<프로젝트>.vercel.app/api/health` 접속 → `{"ok":true,"db":"postgres",...}` 확인
4. 스키마는 첫 요청 때 자동 생성. 수동으로 하려면 로컬에서 `DATABASE_URL=... npm run db:migrate`.

## 4. 배포 후 확인 체크리스트
- [ ] `/demo` 데모 완주 (질문 보내기 → 가상 30명 → 분석 결과 → 재평가 → 비교)
- [ ] 휴대폰으로 QR 참여 → 데모 수업에 직접 답 제출 → 교사 화면에 "직접 참여한 답변" 표시
- [ ] (AI 키 설정 시) 새 수업에서 5명 정도 실제 분석 1회 — 출처 배너가 "AI 분석"인지
- [ ] 수업 삭제 동작

## 5. 알려진 제약
- AI 분석은 응답 후 백그라운드(`after()`)로 실행되며 최대 300초(`maxDuration`). Vercel 플랜별 함수 최대 실행 시간은 배포 시 확인(미검증).
- 속도 제한은 인스턴스 메모리 기반 (IMPOSSIBLE I-07).
- 서버리스 DB 연결: 동시 접속이 많으면 Neon의 pooled 연결 문자열(-pooler) 사용 권장, `DB_POOL_MAX`(기본값 코드 참조)로 조정.
