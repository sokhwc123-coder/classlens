# 쓰기 발자국 (WriteTrail) — 설계서

> "AI를 막는 대신, 과정을 보이게."
> 수업 시간 안에 치르는 고1 영어 쓰기 수행평가를 위한 도구. 학생의 작성 과정과 AI 사용 내역을 교사가 정한 규칙 안에서 기록하고, 교사가 근거를 보고 판단·확인·채점하도록 돕는다.

## 1. 문제 (2025–2026 현장)
- 수행평가 AI 대필: 고교생 대다수가 수행평가에 생성형 AI 사용. 교사 10명 중 7명이 "AI 시대 수행평가는 사실상 불가능"(2026.4 보도). 서울 한 고교는 AI 의심 답안이 무더기로 나와 재시험.
- 정책은 교사에게 일을 넘김:
  - 2025.2학기부터 수행평가는 **수업 시간 내, 교사 관찰 하에**(과제형 금지).
  - 2025.12 '수행평가 시 AI 활용 관리 방안': 교사가 과목별 **AI 사용 수준을 미리 정하고**, 학생은 **출처와 사용 과정을 명기**. 사용 기록을 빠뜨리면 부정행위로 간주.
  - 2026 학생부 기재요령: AI 사용 정황이 있는 결과물은 평가·기록에 반영하지 말 것.
- 그런데 교사가 가진 수단:
  - AI 탐지기는 부정확하다. 특히 **비원어민 영어 글을 AI로 오판**한다(Liang 외 2023: TOEFL 에세이 61%를 AI로 판정). 고1 학생의 영어 글이 바로 이 경우다.
  - 30명이 동시에 쓰는 동안 화면을 다 볼 수 없다.
  - 학생이 '출처·사용 과정'을 손으로 적게 하면 누락되고 검증할 수 없다.
- 해외에는 작성 과정을 기록하는 도구가 있다(Turnitin Clarity, 2025). 하지만 유료 기관 라이선스이고, 한국 수행평가 규정(단계별 허용 수준, 교사 관찰, 구술 확인)에 맞춘 것이 아니며, 고1 영어 쓰기에 맞춘 것도 아니다.

## 2. 해결 아이디어 (핵심 5가지)
1. **단계별 AI 허용 설정**: 교사가 구상, 초안, 고쳐쓰기 단계마다 AI 수준을 고른다: 사용 안 함 / 질문으로만 / 문제 위치만 / 단어 찾기. **'대신 써 주기' 수준은 아예 없다.** 이 제한은 프롬프트에만 두지 않고 **코드 가드로도 강제**한다. 학생 글에 없는 영어 문장(연속 영어 단어 5개 이상)이 AI 응답에 들어 있으면 그 응답을 버린다.
2. **과정 기록과 재생**: 몇 초마다 글 스냅숏을 저장하고, 붙여넣기, 화면 이탈, AI 요청을 사건으로 남긴다. 교사는 타임랩스로 재생하고, 시간에 따른 단어 수 그래프와 초안에서 최종까지의 변화를 본다.
3. **AI 활용 내역서 자동 작성**: 학생이 AI에 무엇을 묻고 무엇을 받았는지, 그 뒤 **해당 문장을 어떻게 고쳤는지**(반영 / 스스로 다르게 / 그대로)가 자동으로 정리된다. 정책이 요구하는 '출처·사용 과정 명기'를 학생이 손으로 쓰지 않아도 빠짐없이 남는다. 학생은 한 줄 성찰만 덧붙인다.
4. **'확인할 지점'과 구술 확인 질문**: AI 사용 여부를 확률로 판정하지 않는다. 대신 대화로 확인할 지점을 근거와 함께 보여 준다(예: 화면을 2분 떠났다 돌아온 직후 45단어가 한 번에 나타남). 학생 자신의 문장을 인용한 **구술 확인 질문 3개**로 수업 중 1~2분 대화하게 하고, 결과를 기록한다. 탐지가 아니라 확인이다.
5. **교사가 채점, 수업으로 되돌리기**: 루브릭 채점은 교사만 한다(AI 점수 없음). 학급 요약에서 AI 피드백 유형(시제, 관사, 연결어 등)이 많이 나온 순서와 단계별 AI 사용량을 보여 주어 다음 수업의 지도 포인트로 쓰게 한다.

## 3. 원칙 (ClassLens 원칙 계승 + 추가)
- AI는 점수를 매기지 않고, 부정행위를 판정하지 않는다. 표시는 "확인할 지점"이고 "의심도 %"는 없다.
- L2 쓰기는 원래 멈춤과 고쳐 쓰기가 많다. 지표에는 "느림·멈춤은 정상"이라고 명시한다. 타자 속도 같은 개인차 지표로 판정하지 않는다.
- 학생은 **무엇이 기록되는지 시작 전에 안내받고 동의**한다: 입력 과정, 붙여넣기, 화면 이탈, AI 대화. 카메라, 다른 앱, 키 하나하나의 입력은 기록하지 않는다. 기록은 담당 교사만 본다.
- 학생 이름과 DB ID는 AI에 보내지 않는다. 글과 과제만 보낸다.
- AI 키가 없어도 핵심 기능은 모두 동작한다(과정 기록, 재생, 확인 지점, 채점, 규칙 기반 구술 질문). 그래서 0원 운영이 가능하다. AI는 선택 기능이다.
- 가상(데모) 데이터는 항상 표시한다(`source` = ai | precomputed | mock).
- 2026 기재요령의 'AI 기록 금지'에 따라 학생부 문구(세특)는 만들지 않는다.

## 4. 사용 흐름 (고1 영어, 50분 중 35분 쓰기)
교사:
1. 새 쓰기 평가를 만든다. 고1 예시 3개(학교에 바라는 점 이메일, 의견 글, 경험 글) 중 하나로 채우거나 직접 쓴다.
   - 조건: 단어 수, 제한 시간.
   - 루브릭: 3~5개 기준, 기준마다 3단계 설명.
   - 단계별 AI 수준.
   - 외부 붙여넣기: 막기(기본) 또는 허용하고 기록.
2. 참여 코드와 QR을 띄운다 → 학생이 참여한다 → 교사가 '시작'을 누른다.
3. 진행 화면: 학생별 단계, 단어 수, 마지막 입력, AI 요청 수, 이탈·붙여넣기 횟수. 교사가 단계를 연다(예: 25분에 '고쳐쓰기' 열기).
4. 마감 → 학생별 과정 리포트에서 재생, 그래프, 변화, AI 활용 내역서, 확인 지점, 구술 질문(확인 결과 기록), 루브릭 채점.
5. 학급 요약 → 다음 수업 지도 포인트.

학생:
참여(코드와 번호·별명) → 기록 안내 동의 → ① 구상(메모, 한국어 가능) → ② 초안 → ③ 고쳐쓰기(초안을 이어서 고침, AI가 허용되면 '문제 위치' 피드백) → ④ 점검(체크리스트, 자동 AI 활용 내역 확인, 한 줄 성찰) → 제출. 제출 후에는 자기 글과 자기 내역만 본다.

## 5. 데이터 모델 (`wt_` 접두사, `src/lib/db/schema.ts` 에 추가)
- `wt_tasks`: id, join_code(UNIQUE, ClassLens lessons 와 겹치지 않게 같은 생성기 + 두 표 모두 확인), teacher_key_hash, title, prompt, grade_label, min_words, max_words, time_limit_min, rubric JSONB, policy JSONB, status('draft'|'open'|'closed'), current_stage(1..4, 교사가 연 최대 단계), is_demo, created_at, opened_at, closed_at, last_activity_at
- `wt_students`: id, task_id, nickname, nickname_key, token_hash UNIQUE, consented_at, is_simulated, created_at, UNIQUE(task_id,nickname_key)
- `wt_docs`: student_id PK, task_id, stage(1..4), plan_text, draft_text, final_text, reflection, submitted_at, updated_at
- `wt_snapshots`: id BIGSERIAL, student_id, task_id, stage, t_ms(과제 시작 기준 경과 ms), text. 학생당 최대 600개, 마지막과 같으면 저장 안 함
- `wt_events`: id BIGSERIAL, student_id, task_id, stage, t_ms, kind('paste'|'paste_blocked'|'away'|'ai'|'stage'|'submit'), data JSONB (paste: {chars}, away: {ms}, ai: {mode, request, response, source}, stage: {from,to})
- `wt_reviews`: student_id PK, task_id, viva JSONB(질문과 교사 확인 결과), viva_source, rubric_scores JSONB {criterionId: level}, teacher_note, updated_at

## 6. API (모두 `/api/write/...`, ClassLens 와 같은 http/handler/rateLimit 사용)
교사(x-teacher-key):
- POST `/api/write/tasks` → {task, teacherKey}
- GET `/api/write/tasks/:id` → TeacherTaskState (과제와 학생별 진행 요약)
- PATCH `/api/write/tasks/:id` {status?, currentStage?} 시작, 단계 열기, 마감
- DELETE `/api/write/tasks/:id`
- GET `/api/write/tasks/:id/students/:sid` → StudentReport (스냅숏, 사건, 글, 지표, 확인 지점, 리뷰)
- POST `/api/write/tasks/:id/students/:sid/viva` → AI 또는 규칙 기반 구술 질문 생성
- PUT `/api/write/tasks/:id/students/:sid/review` {viva?, rubricScores?, teacherNote?}
- GET `/api/write/tasks/:id/summary` → ClassSummary
- POST `/api/write/demo` → 가상 학급 과제(사전 작성 AI 응답, source=precomputed)
학생(x-participant-token):
- POST `/api/write/join` {code, nickname} → {token, studentId, taskId}
- GET `/api/write/me` → StudentState
- POST `/api/write/me/consent`
- POST `/api/write/me/sync` {stage, texts{plan?,draft?,final?}, snapshot?:{t_ms,text}, events:[...]} → {ok, currentStage}
- POST `/api/write/me/ai` {mode, question?} → CoachReply (정책 위반이면 403)
- POST `/api/write/me/submit` {reflection}

## 7. AI (서버 전용)
- `coach`: 정책 수준별 응답(질문 / 문제 위치 / 단어). zod 구조화 출력.
  가드(`src/lib/write/guards.ts`):
  - 인용은 학생 글의 부분 문자열이어야 한다.
  - 응답 안의 영어 연속 단어 5개 이상은 학생 글이나 과제문에 있어야 한다. 없으면 그 항목을 제거하고, 남는 것이 없으면 "도움을 만들지 못했어요"로 처리한다.
  - 단계 한도(기본 단계당 3회)를 넘으면 거절한다.
- `feedback`(D-23, 제출 후): 제출한 최종 글에 `coach` 의 '문제 위치만' 응답을 그대로 써서 '다시 볼 곳'과 잘한 점 초안을 만든다(같은 가드, 고친 문장 없음). `wt_reviews.feedback` 에 `releasedAt=null` 로 저장 → 교사가 항목 삭제·힌트 수정 후 보내기(`PUT .../review {feedback, feedbackRelease:true}`) → 학생 `/api/write/me` 의 `feedback` 에만 나타남. 교사 수정 인용도 최종 글의 부분 문자열이어야 한다(400). 보낸 뒤 다시 만들려면 보내기 취소.
- 기본 정책(D-23): 쓰는 동안 AI 없음(`NO_AI_POLICY`). 프리셋 `DICTIONARY_POLICY`(단어 찾기만), `GUIDED_AI_POLICY`(이전 기본값, 연습용).
- `viva`: 구술 확인 질문 3개(인용 + 질문 + 확인 포인트). 인용 가드를 적용한다. AI가 없으면 규칙 기반으로 만든다(연결어, 가장 긴 문장, 고쳐쓰기에서 가장 많이 바뀐 문장).
- 공급자: Anthropic(claude-opus-5-5, effort low: 학생 대기 시간), mock(테스트), precomputed(데모).

## 8. 과정 지표 (`src/lib/write/process.ts`, 순수 함수, 단위 테스트)
- 쓰기 시간(입력이 있었던 구간 합), 쉬는 시간, 이탈 횟수와 총시간.
- 한 번에 늘어난 최대 단어 수와 그 직전 사건(이탈 복귀, 붙여넣기).
- 지운 글자 수(스냅숏 사이 삭제량 합) = 고쳐 쓴 정도. 초안과 최종 사이 바뀐 문장 수.
- AI 피드백 항목별 후속 행동: 인용 문장이 최종 글에서 그대로 / 바뀜(교정 방향) / 삭제.
- 확인할 지점(판정 아님):
  - `burst_after_away`: 30초 이상 이탈한 뒤 다음 스냅숏에서 25단어 이상 증가
  - `large_paste`: 허용된 붙여넣기 중 15단어 이상
  - `paste_blocked_repeated`: 막힌 붙여넣기 시도 3회 이상
  - `final_unlike_draft`: 최종 글의 문장 70% 이상이 초안과 겹치지 않는데 고쳐쓰기 단계 입력 기록이 적음
  - 문턱값은 상수 한곳에 두고 화면에 그대로 표시한다.

## 9. 데모
가상 학급 24명(가상 이름, '가상' 표시). 다양한 과정을 담는다:
- 차분히 쓰고 고침
- AI 피드백을 반영함
- 피드백을 받고 스스로 다르게 고침
- 이탈 직후 큰 덩어리 등장(확인 지점)
- 붙여넣기 차단 반복
- 아주 짧은 글
심사위원이 **직접 학생으로 2분 써 보고 자기 과정 리포트를 보는** 경로가 핵심 체험이다. 단일 HTML 데모(서버 없음, 브라우저 안 가상 서버)도 제공한다.
