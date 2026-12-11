# ARCHITECTURE

```
학생 휴대폰 (/j/코드 → /play)          교사 노트북 (/teacher/lessons/[id])      프로젝터 (/present)
   │ x-participant-token                   │ x-teacher-key                         │
   └──────────── HTTPS (폴링) ─────────────┴───────────────────────────────────────┘
                              Next.js 16 Route Handlers (src/app/api)
                 handler() 래퍼: 입력 검증(zod) · 오류 변환 · no-store · 속도 제한
                                        │
                     repo.ts (모든 SQL, lesson_id 범위 제한, 권한 확인)
                                        │
                     Postgres (운영) / PGlite (개발·테스트)
                                        │
         analysisService.ts ── after() 백그라운드 ──► ai/analyze.ts 파이프라인
                                                        1. 분류 (6명씩 병렬) → Claude API
                                                        2. guards.ts 결정적 검증
                                                        3. 학급 종합 (패턴·추천·재평가 초안) → Claude API
                                                        4. synthesis 가드
```

## 데이터 모델 (src/lib/db/schema.ts)
- `lessons` 수업 (join_code 6자리, teacher_key_hash, is_demo, join_open, last_activity_at)
- `checks` 질문 (position, kind diagnostic|reassessment, criteria JSON, linked_check_id, status draft|open|closed) — 한 번에 하나만 open
- `participants` 학생 (별명, nickname_key 중복 방지, token_hash, is_simulated)
- `responses` 응답 (check·participant 당 1개, 수정 시 updated_at 갱신)
- `analysis_runs` 분석 실행 (source ai|precomputed|mock, model, prompt_version, summary JSON, usage)
- `classifications` 응답별 판정 (ai_category, criteria, evidence, rationale, flags, teacher_category, teacher_note)
모든 하위 테이블은 ON DELETE CASCADE → 수업 삭제 시 전부 삭제.

## 분석 흐름
1. 교사가 "응답 마감하고 AI 분석" → `POST /api/lessons/{id}/checks/{cid}/analyze` → 한도·중복 실행 확인 → run 생성(202 응답) → `after()` 로 파이프라인 실행.
2. 학생 이름과 DB ID 대신 r1.. 키로 전송. 학생 텍스트는 `‹ ›` 이스케이프 후 `<student_response>` 태그.
3. 가드 결과를 저장, 교사 수정은 응답이 바뀌지 않았으면 재분석 후에도 유지.
4. 교사 화면은 폴링으로 run 상태를 받아 결과 표시. 4분 넘게 running 이면 오류로 표시.

## 재평가 비교 (src/lib/compare.ts)
- 같은 participant 의 1차·재평가 응답을 연결. 수준 순서: 오개념 의심 < 부분 이해 < 개념 이해, 판단 보류는 비교 불가.
- 패턴은 재평가 종합 시 AI가 `prior_key` 로 1차 패턴과 연결(가드가 실제 존재 키만 허용) → "지속된 패턴과 해당 학생" 표시.

## 보안 경계
- 교사 API: `requireTeacher(lessonId, key)` — 키 불일치와 수업 없음은 같은 403.
- 하위 리소스(check, classification, run)는 항상 `lesson_id` 조건 포함 → 다른 수업 ID를 섞어도 404/403.
- 학생 API: 토큰 → participant → 자기 수업의 open check 에만 쓰기. 학생 상태 응답에는 기준·분석·타인 답 없음.
