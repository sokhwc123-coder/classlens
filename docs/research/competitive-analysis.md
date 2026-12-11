# ClassLens 경쟁 분석 (형성평가·AI 서술형 분석 도구)

- 조사일: 2026-12-11
- 조사 방법: WebSearch(standard 위주, 일부 extended). **이 세션은 네트워크 제한으로 WebFetch가 전부 실패했다**(curipod.com, help.wayground.com, goformative.com 접속 불가, reddit 차단). 그래서 아래 사실은 모두 **검색 결과 요약/스니펫**에 근거하고, 공식 페이지 원문을 직접 읽어 확인한 것은 하나도 없다. 가격이나 요금제 제한처럼 중요한 수치는 공식 페이지에서 다시 확인해야 한다.
- 표기: [공식] 회사 자체 페이지·도움말·블로그, [3자] 리뷰 사이트·언론·연구, [교사] 독립 사용자 의견. 확인하지 못한 항목은 "미확인"으로 적었다.

---

## 0. 핵심 결론 (먼저 읽기)

1. **"결과를 수업 조정으로 연결한다"는 차별화 가설은 약하다.** 이미 여러 제품이 같은 주장을 공식적으로 내세우고 있다.
   - Curipod: 교사가 수업 목표를 입력하면 가장 흔한 이해/오개념을 찾아 주고, 오개념 요약과 지원이 필요한 학생을 보여 준다고 주장한다 [공식/3자].
   - Brisk Teaching(Boost): Insights Summary가 "학급이 맞힌 것, 어려워하는 것, 다음에 해볼 것"을 정리하고, "Next Ideas"(2026-01 블로그)는 인사이트를 후속 활동으로 바꿔 준다 [공식].
   - Mentimeter: 개방형 응답 AI 요약, 그리고 응답 10개 초과 시 AI 그룹핑 [공식 도움말].
   - Wayground: 기준을 입력하면 개방형 응답을 AI로 평가(부분점수 포함)하고, "Analyze w/ AI"로 도움이 필요한 학생과 취약 기술을 표시한다 [공식 도움말].
2. **한국에서는 교육청 AI 서·논술형 채점 시스템이 무료 공공 경쟁자다.** 경기 하이러닝, 서울 채움AI, 대구 뎁스, 서울·충남·세종·경북 공동운영 협약, 부산 도입 계약이 있고, 교육부는 2029년까지 17개 시도 구축 계획이다. 다만 이 시스템들은 **채점과 개인별 피드백** 중심으로 소개되며, 수업 중 오개념 군집이나 재평가 연결은 보도에서 확인되지 않았다.
3. **찾지 못한 것:** "같은 성취기준에 대한 1차 → 재평가를 연결해 학생별 전후 변화를 보여 주는" 기능은 조사한 어느 제품에서도 확인되지 않았다. 다만 이는 "없음이 확인됨"이 아니라 **"검색으로 발견하지 못함"**이다.
4. **교사들은 AI 채점을 불신한다.** 전국중등교사노조 설문에서 AI 채점 경험 교사 734명 중 14.6%만 결과를 신뢰했고, 64.1%는 "재확인 때문에 업무가 늘었다"고 답했다. 그래서 "채점 도구"로 포지셔닝하면 불리하다.
5. **이름 충돌:** "ClassLens"라는 이름의 Google Classroom용 AI 채점 도구(Evolved Academics)가 이미 Google Workspace Marketplace와 G2에 있다. 이름 재검토가 필요하다.
6. **규제 장벽:** 2026년부터 학생 개인정보를 처리하는 학습지원 소프트웨어는 교육부 기준 충족과 학교운영위원회 심의가 필요하다(초·중등교육법 제29조의2 관련 보도). 소규모 팀에게 큰 진입 장벽이다.

---

## 1. 요약 비교표

범례: O = 검색에서 확인됨, △ = 부분적이거나 조건부, X = 해당 기능이 없다는 근거 확인, ? = 미확인

| 제품 | 개방형/서술형 응답 | AI 개인별 채점·피드백 | AI 학급 수준 오개념 군집/요약 | AI 후속 지도 추천 | 1차→재평가 연결 | 학생 로그인 | 무료 범위 | 한국어 |
|---|---|---|---|---|---|---|---|---|
| Kahoot | △ (의견수집용 250자, 점수 없음, 16세 이상) | X (확인 못 함) | ? | ? | ? | 불필요(일반적, 미확인) | 플레이어 수 제한(수치 불명확) | O (2022 한국어 지원 블로그) |
| Wayground (구 Quizizz) | O | O (Evaluate with AI, 기준 입력, 부분점수, 교사 확정) | △ (Analyze w/ AI: 도움 필요 학생·취약 기술) | △ (재교수/복습 판단 언급, 공통평가 리포트) | ? | △ (Playground는 계정 불필요, 일반 참여는 계정 안내 문서 존재) | Starter 무료, 라이브러리 20개 제한 | ? |
| Formative | O | O (AI가 루브릭 기반 점수·피드백 초안, 교사 검토) | ? | ? | ? (표준 추적 기능은 유료 플랜) | ? | 무료 교사 플랜 있음, Classroom $249/년 | ? |
| Nearpod | O | X (개방형은 수동 채점, AI는 문항 생성) | X (확인 못 함) | ? | ? | ? | ? | ? |
| Curipod | O | O (루브릭 기반 점수·피드백, 교사가 수정 가능) | O (흔한 이해·오개념 요약, 지원 필요 학생) [공식 주장] | △ (다음 수업 계획에 활용, 재교수용 수업 생성) | ? | 불필요(코드 참여) | 무료(주간 글쓰기 세션 등, 출처별 상이) | ? |
| Pear Deck | O | △ (루브릭 기반 점수 제안·피드백, 개방형 명시 없음) | ? | ? | ? | 불필요(교사가 켜면 로그인) | 30일 프리미엄 체험, 무료 범위 미확인 | ? |
| Mentimeter | O | X (채점 목적 아님) | O (AI 요약 + AI 그룹핑) | ? | ? | 불필요(일반적, 미확인) | 무료는 참여자 50명 제한(월/발표당 출처 상이), AI insights 무료 제외 | ? |
| Padlet | O (게시판) | X (확인 못 함) | X (요약 기능 확인 못 함) | ? | ? | ? | 무료 패들렛 3개 | ? |
| Socrative | O (단답) | X (AI 채점 확인 못 함, 수동채점/부분점수는 Pro) | △ (무료에도 "report analysis" AI 소량 제공) | ? | ? | ? | 무료: 퀴즈 5개, 방 1개, 50명 | ? |
| Edpuzzle | O (영상 내 개방형) | O (Autograde: 모범답안 입력, 교사 수정) | ? | ? | ? | ? | ? | ? |
| Brisk Teaching | O (Docs·Boost 활동) | O (Docs 피드백, 루브릭, 교사 승인 후 게시) | O (Insights Summary) | O (Next Ideas, 학교·교육청 플랜) | ? | ? | 무료 크롬 확장, Pro 약 $99.99/년(3자) | ? |
| MagicSchool | O (Rooms) | O (루브릭 기반 피드백 초안) | ? | ? | ? | ? | 교사 무료(제한 범위 출처별 상이) | ? |
| 띵커벨 | △ (단답형, 서술형 미확인) | ? | ? | ? | ? | ? | 앱스토어 무료 표기 | O |
| 클래스카드 | ? (단어장 중심) | ? | ? | ? | ? | ? | ? | O |
| 클래스팅 AI | △ | △ (자동채점·학습리포트, 서술형 방식 미확인) | ? | ? | ? | ? | ? | O |
| 하이클래스 | X (학급소통·알림장 앱) | X | X | X | X | 필요(앱) | ? | O |
| 교육청 AI 서·논술형(하이러닝·채움AI 등) | O (손글씨 OCR 포함) | O (루브릭 기반 자동채점·개인별 피드백) | △ (통계분석 단계 언급) | ? | ? | 교육청 계정 | 무료(공공) | O |

---

## 2. 제품별 노트

### 2.1 Kahoot
- 해결하는 문제: 게임형 퀴즈로 참여와 즉시 확인을 돕는다.
- 개방형: "Open-ended" 질문은 의견 수집용이고 최대 250자, 점수가 없으며 결과는 게임 리포트에서 본다 [공식] https://support.kahoot.com/hc/articles/26630693428883. 2026 Q3 뉴스레터에 따르면 Brainstorm/Word Cloud/Open-ended는 16세 이상 학생에게만 제공된다 [공식] https://support.kahoot.com/hc/en-us/articles/37500117906589. 예전에 "open-ended"로 불리던 채점형 유형은 "Type answer"로 이름이 바뀌었다.
- AI: 문항 생성기와 AI Assistant만 확인했고, 응답 분석 AI는 확인하지 못했다 https://kahoot.com/kahoot-ai/.
- 한국어: 2022년 한국어 지원 발표 [공식] https://kahoot.com/blog/2022/09/06/kahoot-available-korean-2/.
- 가격과 무료 제한: 요금표에 플레이어 수 10/25/50 등이 있지만 무료 플랜과의 대응은 미확인이다 https://kahoot.com/register/pricing-schools.
- 한계(3자): EdWeek는 단순 사실 회상을 넘어서는 평가에 한계가 있다고 지적한다 https://edweek.org/technology/4-things-educators-need-to-know-about-kahoot/2023/08.

### 2.2 Wayground (구 Quizizz)
- 2025-06 리브랜딩과 AI 기능 발표 [3자] https://thejournal.com/articles/2025/06/24/quizizz-rebrands-as-wayground-announces-new-ai-features.aspx
- 개방형 AI 평가: 교사가 "Evaluate with AI"를 켜고 평가 기준(키워드 등)을 입력하면 부분점수가 기본으로 켜진다. 개방형 질문 자체는 모든 플랜에서 쓸 수 있다 [공식 도움말] https://help.wayground.com/support/solutions/articles/158000404055-auto-evaluate-open-ended-audio-responses-with-ai. 오디오 지원에 대해서는 도움말끼리 서로 다르게 적혀 있다.
- "AI가 1차 평가하고 교사가 확정한다" [공식] https://wayground.com/home/back-to-school
- 리포트 AI: "Analyze w/ AI" 탭이 도움이 필요한 학생과 어려워하는 기술을 표시한다. 이름과 이메일은 AI로 보내지 않는다. 회사 스스로 "부정확할 수 있다"고 경고한다 [공식] https://help.wayground.com/support/solutions/articles/158000404060-analyze-reports-with-wayground-ai
- 공통평가 클래스 리포트는 재교수/복습 판단을 돕는다고 하지만 교육청 단위 기능이다 [공식] https://help.wayground.com/support/solutions/articles/158000432331-understanding-your-common-assessment-class-report-for-teachers
- 학생 로그인: Playground는 계정이 필요 없다고 되어 있다 https://help.wayground.com/support/solutions/articles/158000451315-about-playground. 반면 일반 참여 가이드는 로그인을 안내한다 https://waygroundorg.freshdesk.com/support/solutions/articles/158000404945-join-a-wayground-session-as-a-student. 둘이 상충하므로 미확인으로 둔다.
- 무료: Starter 플랜, 라이브러리 20개 제한 [공식] https://help.wayground.com/support/solutions/articles/158000405121-library-storage-what-happens-when-i-hit-the-limit-of-20-resources-. 무료 30명 제한은 3자 블로그 주장이라 미확인이다.
- **ClassLens와 겹치는 부분:** 기준 기반 개방형 AI 평가, 교사 확정, 학급 수준 약점 표시.

### 2.3 Formative (formative.com, 구 goformative)
- AI 피드백: 학생 응답을 바탕으로 피드백 초안을 생성하고, 교사가 검토·수정한 뒤 보낸다. Short Answer, Free Response 등을 지원한다 [공식 도움말] https://help.formative.com/en/articles/7937138-ai-generated-feedback-beta-feature
- 2026 업데이트: AI가 자유응답을 루브릭으로 채점하고 피드백 초안을 만든다 [공식] https://help.formative.com/en/articles/16075120-back-to-school-2026-formative-updates
- AI 기능 목록 [공식] https://help.formative.com/en/articles/12037990-ai-supported-features-in-formative
- 요금: Paid Teacher(구 Silver)와 Classroom $20.75/월(연 $249), School & District(구 Gold)는 견적, 무료 교사 플랜 있음 [공식] https://www.formative.com/pricing , https://help.formative.com/en/articles/10317251-updates-to-formative-plans-starting-january-30. AI 채점이 어느 플랜에 포함되는지는 미확인이다.
- 학급 수준 오개념 군집, 재평가 연결, 학생 로그인 여부: 모두 미확인.
- **겹치는 부분:** 서술형 AI 채점·피드백 초안과 교사 검토. 오개념 군집은 확인하지 못했다.

### 2.4 Nearpod
- AI는 문항·수업 생성(AI Question Generator 등)에 쓰인다 [공식] https://nearpod.com/blog/updates-back-to-school-2025/ , https://nearpod.com/blog/whats-new-with-nearpod-back-to-school-2026/
- 개방형은 교사가 수동 채점한다(과거 업데이트 기준). 개방형 응답을 AI로 요약하는 기능은 확인하지 못했다.
- 가격, 로그인, 한국어: 미확인.

### 2.5 Curipod (가장 직접적인 해외 경쟁자)
- 공식 주장:
  - 학생이 응답하면 AI가 즉시 구체적인 개선 제안을 준다. 교사는 응답에서 오개념을 찾아 수업을 조정할 수 있다 https://curipod.com/c/blog-posts/why-feedback-fuels-learning-and-how-curipod-makes-it-easy
  - 시험대비 페이지에 따르면 **흔한 오개념 요약과 가장 지원이 필요한 학생**을 제공하고, 수업 후 Curipod Report를 자동 생성한다. 주(州) 시험 루브릭 기반 점수·피드백도 제공한다 https://curipod.com/c/nystp-test-prep , https://curipod.com/c/pssa-test-prep
  - 교사가 AI 피드백을 학생에게 전달하기 전에 검토·편집할 수 있다 https://curipod.com/c/blog-posts/ai-feedback-student-writing-teacher-controlled-beats-chatbot
- 3자: Alice Keeler(2025-01) 리뷰는 교사가 수업 목표를 주면 가장 흔한 이해와 오개념을 찾아 주는 인사이트 기능을 설명한다 https://alicekeeler.com/2025/01/28/curipod-ai-for-collaboration/
- 로그인: 코드로 참여하고 계정이 필요 없다 [3자] https://kuraplan.com/reviews/curipod-review
- 요금: 무료 플랜(주간 글쓰기 세션)과 학교·교육청 견적 플랜 [공식] https://curipod.com/pricing. 무료 제한(응답 1,000자, 루브릭 커스텀 불가 등)은 출처마다 달라 미확인이다.
- 포지셔닝: 미국 ELA 글쓰기(RACE, CER)와 시험대비 중심. 정확도에 대한 독립 검증은 찾지 못했다.
- 한국어 지원, 재평가 연결: 미확인.
- **겹치는 부분 (가장 크다):** 성공기준/목표 기반 분석, 오개념 요약, 지원 필요 학생 식별, 교사 검토, 무로그인 참여. ClassLens 핵심 가치의 상당 부분이 공식 주장 수준에서는 이미 존재한다.

### 2.6 Pear Deck (GoGuardian)
- 2025년 AI 확장 발표. 루브릭 기반 **점수 제안과 피드백**을 주고 교사가 반환 전에 수정한다 [공식] https://www.peardeck.com/ai , https://thejournal.com/articles/2025/09/15/pear-deck-learning-debuts-new-ai-features.aspx
- 학생은 계정 없이 joinpd.com 코드로 참여한다. 교사가 원하면 이메일 로그인을 켤 수 있다 [공식] https://docs.goguardian.com/products/pear-deck/join-a-session
- 30일 프리미엄 자동 체험, 무료 범위는 미확인 https://docs.goguardian.com/products/pear-deck/create-a-pear-deck-account
- 오개념 군집, 재평가: 미확인.

### 2.7 Mentimeter
- Open Ended와 Word Cloud 응답의 AI 요약 [공식] https://help.mentimeter.com/en/articles/9546231-summarize-free-text-responses
- 응답이 10개를 넘으면 AI 그룹핑 도구가 자동으로 나타난다 [공식 도움말, 검색 요약 기준]
- 무료 계정에는 AI insights와 사후 인사이트가 제외된다 [공식] https://help.mentimeter.com/en/articles/1258367-what-is-included-in-the-free-account. 참여자 50명 제한은 출처별로 월 단위/발표 단위가 다르다(G2 리뷰, AhaSlides).
- 성격: 발표·설문 도구이며 성공기준 기반 판정은 확인하지 못했다.
- **겹치는 부분:** 자유응답 AI 군집과 요약. 이 기능 자체는 범용 기능이 되었다는 뜻이다.

### 2.8 Padlet
- AI는 보드 생성(Magic Padlet), Teaching Assistant, 부적절 게시물 차단(Safety Net)에 쓰인다 [3자/공식 블로그] https://padlet.blog/teaching-assistant/ , https://www.edutopia.org/article/padlet-ai-tools-support-students/
- 게시물 AI 요약은 확인하지 못했다.
- 무료: 패들렛 3개 (Toolradar, 2026-11-16 확인 기준) https://toolradar.com/tools/padlet/pricing
- 한국 내 사용 실태: 미확인.

### 2.9 Socrative
- 무료: 퀴즈 5개, 방 1개, 활동당 50명, 리포트 30일, 주간 소량 AI(문항 생성, 리포트 분석). Pro는 좌석당 월 $16.67(연납) [공식] https://socrative.com/plans/
- 단답 AI 채점은 확인하지 못했다. 수동채점과 부분점수는 Pro 기능이다(2022 블로그) https://www.socrative.com/blog/weighted-questions-and-manual-grading

### 2.10 Edpuzzle
- Autograde: 교사가 모범답안을 입력하면 AI가 개방형 문항을 채점하고 교사가 수정할 수 있다 [공식] https://support.edpuzzle.com/hc/en-us/articles/14355700455693-How-do-I-use-Autograde-for-open-ended-questions , [3자] https://www.controlaltachieve.com/2023/12/edtech-cool-tool-edpuzzle-teacher-assist.html
- 플랜 제한, 학급 수준 분석: 미확인.

### 2.11 Brisk Teaching (수업 조정 추천 측면에서 가장 직접적인 경쟁자)
- Google Docs 피드백: 루브릭에 맞춰 Glows & Grows / Targeted / Rubric / Next Steps 모드를 지원하고, 교사가 승인하기 전에는 학생에게 보이지 않는다 [공식] https://www.briskteaching.com/feedback , https://briskteaching.com/tools/give-feedback
- Boost Learning Insights: 누가 참여하는지, 누가 막혔는지, 학생별 강점과 성장 영역을 보여 준다 [공식] https://www.briskteaching.com/briskboost
- Batch Feedback 이후 Insights Summary는 학급이 맞힌 것, 어려워하는 것, **다음에 해볼 것**을 정리한다 [공식, 검색 요약]
- **Next Ideas** (2026-01-05 블로그): 인사이트를 맞춤 후속 활동으로 바꾸고, 교사가 미리보기·배정·편집한다 [공식] https://www.briskteaching.com/post/personalize-learning-from-learning-insights-with-brisk-next-ideas
- Learning Insights는 School/District 계정에서만 제공된다 [공식] https://www.briskteaching.com/post/brisk-guide-to-test-prep-season
- 가격: 무료 크롬 확장. Educator Pro $99.99/년은 3자 정보라 미확인 https://chrome.google.com/webstore/detail/brisk-teaching/pcblbflgdkdfdjpjifeppkljdnaekohj
- **겹치는 부분:** "인사이트 → 다음 지도 활동"이라는 흐름이 ClassLens의 차별화 가설과 거의 같다. 다만 Google 생태계(Docs·Classroom)와 학교 라이선스가 전제다.

### 2.12 MagicSchool
- 교사용 도구 80개 이상, 루브릭 기반 피드백 초안, 교사가 통제하는 Student Rooms [3자] https://fast.io/resources/magic-ai-review-2026/ , [공식] https://www.magicschool.ai/blog-posts/ai-teaching-tools-updates-2026
- 교사 무료. 무료 한도는 출처마다 다르다 https://magicschool.ai/
- 실시간 학급 응답 분석, 오개념 군집: 미확인.

### 2.13 한국 서비스
- **띵커벨 (아이스크림미디어):** 퀴즈(선택형, 단답형, OX)와 토의·토론 도구(신호등, 가치수직선, 띵킹보드 등). 앱스토어에 무료로 표기되어 있다 https://apps.apple.com/kr/app/id1473391101. 2026-04에 사이트를 개편하고 교사 대시보드와 학생 '클래스'를 도입했다 https://view.asiae.co.kr/article/2026041309184158626. 서술형 AI 분석은 미확인이다.
- **클래스카드:** 영어 교사 11만 명, 학생 230만 명이 쓰는 단어학습 앱(앱스토어 설명) https://apps.apple.com/app/id1176435331. 서술형 AI 채점은 미확인이다. 영어 교사 접점이 넓다는 점이 중요하다.
- **클래스팅 AI:** 과제 자동채점, 학습 리포트, 진단(CAT), 맞춤 추천, "교사 주도 AI 평가"(2024 기사) https://www.unicornfactory.co.kr/article/2024072215491357930. 서술형 분석 방식은 미확인이다.
- **하이클래스:** 알림장, 가정통신문, 설문, 출결, 학부모 소통 앱(아이스크림미디어). 평가 도구가 아니다 https://apps.apple.com/KR/app/id1472488819
- **교육청 AI 서·논술형 평가 시스템 (가장 중요한 국내 경쟁·보완재):**
  - 경기 하이러닝: 성취기준과 루브릭 기반 자동채점과 개인별 피드백, 손글씨 OCR. 중등은 2025-07-02 개통, 초등은 2025-09부터 확대. 국어·사회·과학에서 2026년 전 교과로 확대 예정 https://www.goe.go.kr/goe/na/ntt/selectNttInfo.do?nttSn=108626 , https://www.dailian.co.kr/news/view/1578087/
  - 서울 채움AI: AI 채점과 피드백 보조, 교사 채점과 비교해 확정. QWK 0.8 이상(교육청 설명). 실천학교 66곳에서 120곳으로 늘었다 https://supple.kr/news/cmxfky4ynl2pldgw06b1jex0m
  - 대구 뎁스(26.8억 원), 경북·서울·충남·세종 공동운영 협약, 부산 도입 계약 https://www.fnnews.com/news/202610061831244402 , https://news.mtn.co.kr/news-detail/2026091714075215472
  - 교육부: 2029년까지 17개 시도 AI 채점 체계 구축 https://www.mt.co.kr/policy/2026/08/05/2026080416122870996
  - 성격: **평가(수행평가·지필 서논술형) 채점의 효율화**가 목적이고, 오개념 군집, 수업 중 재지도, 재평가 연결은 보도에서 확인하지 못했다. 영어 교과 적용 여부도 미확인이다(경기는 2026 전 교과 확대 "예정").
- **AI 디지털교과서(AIDT):** 2025-08-04 초·중등교육법 개정으로 '교육자료'로 격하되어 학교장 재량으로 쓰게 됐고, 2026학년도 검·인정은 중단됐다 https://www.khan.co.kr/article/202508041631001. 고등 영어의 2026 실제 활용률은 미확인이다. 한 기획기사는 활용률 8.1%를 주장하지만 검증되지 않았다 https://www.youthassembly.kr/news/971127
- **구글 클래스룸, 패들렛의 한국 사용 실태:** 신뢰할 만한 통계를 찾지 못했다. 미확인.

---

## 3. 교사 의견 (독립 의견과 연구)

- 전국중등교사노조 설문(2026, 2,427명 중 AI 채점 경험자 734명): AI 결과를 신뢰한다는 응답은 14.6%, 재확인 때문에 업무가 늘었다는 응답은 64.1%, AI와 교사 판단이 달랐던 적이 있다는 응답은 77.4%, 시간 단축에 도움이 됐다는 응답은 36.3% https://v.daum.net/v/20260407143301760 , https://www.heraldk.com/article/2026040621312245110. 노조 주관 조사라는 점에 유의해야 한다.
- 경기교육연구원(교사 105명): AI 채점 신뢰도는 5점 만점에 3.84점. 서울교육청 연구는 글쓰기형 채점 시간이 최대 78% 줄었다고 보고했다(같은 보도 내 인용) https://www.hangyo.com/mobile/article.html?no=110011
- 한국교육신문 연재: 평균은 사람과 비슷해도 개별 답안에서 점수가 크게 벗어날 수 있고, AI 1차 점수가 교사 판단을 끌어당기는 앵커링 효과가 있으며, 책임은 교사가 진다 https://www.hangyo.com/mobile/article.html?no=110010 , https://www.hangyo.com/mobile/article.html?no=110012. AI가 핵심어만 보고 이해했다고 추정하는 경향도 지적됐다 https://www.hangyo.com/mobile/article.html?no=110013
- UGA 연구(중학교 서술 응답, Mixtral): 루브릭이 없으면 사람과 일치율 약 33.5%, 루브릭이 있으면 50%를 조금 넘는다. 키워드 지름길에 의존한다 https://coe.uga.edu/news/2025-05-ai-may-speed-up-the-grading-process-for-teachers/
- UW 파일럿(K-12 교사 19명): 빠른 형성 피드백은 높이 평가하지만 자동 **점수**는 불신하고 사람의 감독을 원한다 https://arxiv.org/pdf/2506.07955v1.pdf
- 퀴즈 도구의 한계: 사실 회상에 그치고 평가 깊이가 부족하다는 지적 https://edweek.org/technology/4-things-educators-need-to-know-about-kahoot/2023/08
- 일반고는 학급당 24~35명(경기 2026)이라 문장 단위 피드백을 교사가 직접 하기 어렵다(검색 요약, 출처 기사 특정 미확인).
- Reddit r/Teachers 원문은 접근이 차단되어 확인하지 못했다(미확인).

---

## 4. 갭 분석

### (1) 기존 도구가 해결하는 것
- 참여와 즉시 확인(Kahoot, 띵커벨, Wayground, Mentimeter): 객관식과 단답 중심.
- 서술형 AI 채점과 개인 피드백 초안, 교사 검토(Formative, Wayground, Edpuzzle, Pear Deck, Brisk, MagicSchool, Curipod, 교육청 시스템): **이미 범용 기능이 되었다.**
- 자유응답 군집과 요약(Mentimeter, Curipod): 역시 범용화되고 있다.
- 인사이트에서 후속 활동 생성까지(Brisk Next Ideas, Curipod 재교수 수업 생성): 존재하지만 학교 라이선스와 Google/미국 ELA가 전제다.

### (2) 남는 갭 (근거 수준 표시)
- **G1. 같은 목표에 대한 1차 → 재평가 연결과 학생별 전후 변화:** 어떤 제품에서도 확인하지 못했다. 가장 유력한 빈칸이지만 "발견 못 함"일 뿐이다.
- **G2. 분류의 성격:** 기존 도구는 점수/루브릭 레벨을 내놓는다. "이해 / 부분 / 오개념 가능성 / **증거 불충분**" 같은 진단 범주와 학생 원문 인용 근거를 명시하는 제품은 확인하지 못했다. 교사 불신(14.6%)과 키워드 지름길 문제를 정면으로 다루는 설계다.
- **G3. 한국어·영어 혼용 설명:** 영어 문법을 한국어로 설명하는 답안을 분석하는 것이 해외 도구에서 되는지 미확인이다. 교육청 시스템은 한국어 교과(국어·사회·과학) 중심으로 출발했다.
- **G4. 수업 중 50분 루프:** 교육청 시스템은 평가 채점 효율화가 목적이고, 수업 중 진단 → 재지도 → 재확인을 겨냥한다는 보도는 없다.
- **G5. 성적에 반영하지 않는 형성평가 포지셔닝:** 점수를 내지 않으면 책임과 공정성 논쟁에서 벗어난다. 교사들은 "형성 피드백은 좋지만 자동 점수는 불신"한다(UW 연구, 교사노조 설문).

### (3) ClassLens는 클론인가? 정직한 평가
- **겹치는 부분 (높음):**
  - 성공기준 기반 AI 분류는 Wayground(기준 입력), Curipod(수업 목표), Formative·Brisk(루브릭)와 겹친다.
  - 오개념 군집은 Curipod(공식 주장)와 Mentimeter(그룹핑)가 이미 한다.
  - 후속 교수 추천은 Brisk Insights Summary("what to try next")와 Next Ideas가 사실상 같은 개념이다.
  - 교사 수정과 확정은 모든 경쟁사의 기본값이다.
  - 무로그인 코드 참여는 Curipod, Pear Deck, Kahoot 계열과 같다.
- **겹치지 않는 부분 (확인된 범위 내):** 1차-재평가 링크와 학생별 전후 비교, '증거 불충분' 범주와 원문 인용 강제, 한국 고교 영어문법 + 한국어 설명 특화.
- 결론: 기능 목록으로 보면 **ClassLens의 핵심 기능 5개 중 3~4개는 이미 경쟁사에 있다.** "결과를 수업 조정으로 연결"이라는 가설만으로는 Brisk·Curipod와 구분되지 않는다. 차별점은 **재평가 루프의 폐쇄**와 **한국 맥락**에만 남는다.

### (4) 교사가 ClassLens를 고를 이유 (가설)
- 해외 도구는 영어 UI와 미국 기준이 전제이고, 학교 라이선스가 필요한 기능(Brisk Learning Insights 등)이 많다. 한국 교사 개인이 무료로 바로 쓰기 어렵다(가격과 한국어 지원은 대부분 미확인).
- 교육청 시스템은 무료지만 평가·채점 절차 중심이라 수업 중 가볍게 쓰는 형성평가와는 용도가 다르다.
- "점수 대신 근거가 있는 진단, 그리고 재확인으로 변화 증명"은 교사가 AI 판단을 빠르게 검증하게 해 준다. 검증이 업무 증가라는 불만(64.1%)을 줄이는 설계가 핵심 셀링 포인트가 될 수 있다. 다만 이것이 실제로 시간을 줄이는지는 검증되지 않았다.

### (5) 한국 특화 기회
- **한·영 혼용 답안:** "to부정사가 형용사적으로 쓰여서 앞의 명사를 꾸며줌" 같은 답안. 문법 메타언어를 한국어로 설명하는 것이 한국 영어 수업의 현실이다(정량 근거는 미확인, 도메인 가정).
- **과정중심평가와 수행평가:** 교육청 시스템이 수행평가 채점을 맡는다면, ClassLens는 그 **이전 단계**인 형성 진단과 재지도를 맡아 보완재가 될 수 있다. 경쟁하기보다 "교육청 시스템과 함께 쓰는" 포지셔닝이 가능하다.
- **교과세특:** 2026 기재요령은 AI 문장을 그대로 입력하는 것을 금지하고, 작성 주체는 교사 본인의 관찰이어야 한다(언론·블로그 요약) https://www.wikitree.co.kr/articles/1141045 , https://star.moe.go.kr/web/contents/m21100.do. 따라서 세특 **문장 생성**은 위험하다. 대신 "학생별 전후 변화 근거 기록(원문 인용)"을 교사가 관찰 자료로 쓰도록 돕는 것까지가 안전선이다.
- **개인정보와 학운위 심의:** 학생 개인정보를 처리하는 학습지원 SW는 교육부 기준 준수와 학교운영위원회 심의가 필요하다. 교사가 학생 개인정보 처리 없이 쓰는 SW는 예외라고 보도됐다 https://www.mt.co.kr/policy/2025/12/29/2025122913033220556 , https://www.etnews.com/20260107000174. 심의 면제 법안도 발의됐다(통과 여부 미확인) https://www.hangyo.com/mobile/article.html?no=106988. 그래서 **무가입, 이름 미수집(번호나 닉네임), 세션 후 원문 자동 삭제**를 설계해 "개인정보 비처리" 쪽으로 최대한 가는 것이 영업상 결정적이다. 다만 닉네임과 답안도 개인정보로 해석될 수 있으니 법률 검토가 필요하다(미확인).
- **50분 수업:** 문항 1개 → 3~5분 응답 → AI 분석 → 교사 1~2분 검토 → 10분 재지도 → 재평가 1문항으로 한 차시 안에서 루프를 닫을 수 있다(설계 가정, 실측 없음).
- **1인 1기기:** 전국 보급률 약 62.3%, 1인당 0.85대(KERIS, 보도 인용)로 지역 격차가 크다 https://www.segye.com/newsView/20231106518711. 서울 디벗 등은 중학교 중심이다. 고교는 학생 개인 휴대폰을 써야 하는 경우가 많고, 휴대폰 사용 제한 정책과 충돌할 수 있다(고교 휴대폰 수업 사용 규정은 미확인).

### (6) 반복 사용 이유
- 재평가 링크 자체가 반복을 만든다(1차 → 재평가 → 단원 누적 변화).
- 오개념 라이브러리 누적: "이 문법 목표에서 우리 반, 작년 반에 자주 나온 오개념"을 보여 줄 수 있다.
- 문항·성공기준 템플릿 공유(고교 영어문법 성취기준별).
- 수행평가 전 사전 진단 데이터로 활용(교육청 시스템 사용 전 단계).
- 반대 리스크: 오분류가 잦으면 검토 비용 때문에 이탈한다(교사노조 64.1% 데이터).

### (7) 소규모 팀이 이길 수 있는 지점
- 범용 플랫폼(퀴즈, 슬라이드, LMS)과 정면으로 경쟁하지 말 것.
- **좁은 수직 영역: "고교 영어 문법 개념 설명형 형성평가 + 재평가"**. 목표별 오개념 분류 체계를 직접 큐레이션하는 것이 데이터 해자가 된다. 대형사는 이 정도 세부까지 내려오지 않는다.
- 교사 개인이 5분 안에 시작할 수 있을 것(무가입·무설치). 학교 라이선스가 필요한 Brisk와 교육청 계정이 필요한 공공 시스템이 비어 있는 자리다.
- 정확도와 신뢰성을 기능으로 만들 것: 근거 인용, '증거 불충분', 교사 수정 로그, 반 단위 일치율 표시.

---

## 5. 포지셔닝 권고 (차별화 가설 재정의)

**기존 가설("결과를 보여 주는 도구가 아니라 수업 조정과 재평가로 연결하는 도구")은 약하다.** 앞부분인 "수업 조정 연결"은 Brisk와 Curipod가 이미 공식적으로 주장하고 있다.

**더 날카로운 가설 제안:**
> "한 차시 안에서 '진단 → 재지도 → 재확인'을 닫고, 같은 성공기준에서 학생별로 **무엇이 바뀌었는지를 원문 근거로 증명**해 주는 한국 고교 영어 형성평가 도구. 점수를 매기지 않으므로 성적 책임 논란이 없다."

세부 원칙:
1. **점수 없음:** 진단 범주와 근거 인용만 제공해 AI 채점 불신을 회피한다. 교육청 채점 시스템과는 보완 관계로 둔다.
2. **변화의 증거:** 전후 비교와 오개념 해소율이 핵심 화면이다. 이것이 유일하게 경쟁사에서 확인되지 않은 요소다.
3. **검토 시간 KPI:** "교사 검토 30명 기준 2분 이내"를 목표로 제시하고 측정한다. 64.1%의 "업무 증가" 불만에 대한 직접적인 답이다.
4. **개인정보 최소화:** 무가입, 이름 미수집, 원문 보관기간 최소화로 학운위 심의 부담을 낮추는 방향(법률 검토 필요).
5. **이름 변경 검토:** "ClassLens"는 Evolved Academics의 Google Classroom AI 채점 도구와 이름이 같다 https://workspace.google.com/marketplace/app/classlens/135589175772 , https://g2.com/products/classlens/reviews

검증해야 할 가설(파일럿에서 측정):
- 교사가 재평가 링크를 실제로 쓰는가? 재평가 문항을 만드는 부담을 AI가 대신해 줘야 하는가?
- 한·영 혼용 답안에서 오개념 분류의 교사 일치율은 얼마인가?
- 50분 수업 안에서 루프가 실제로 닫히는가?

---

## 6. 미확인 항목 목록

- 모든 공식 페이지 원문: WebFetch가 차단되어 검색 요약으로만 확인했다. 공식 도메인 허용 후 재검증이 필요하다.
- Curipod: 오개념 요약의 실제 작동 방식과 정확도, 한국어 지원, 무료 플랜 제한(응답 글자수, 루브릭), 재평가 연결 여부.
- Brisk: Next Ideas의 플랜 제한, 실제 가격, 한국어 지원, 실시간 수업 중 사용 가능 여부.
- Formative: AI 채점이 포함되는 플랜, 학급 수준 군집 기능, 학생 로그인 필요 여부.
- Wayground: 무료 참여자 수 제한(30명은 3자 주장), 학생 무계정 참여 범위, 한국어 지원, 오디오 AI 평가 지원 여부(도움말끼리 상충).
- Mentimeter: 무료 50명 제한의 단위, 무료에서 요약·그룹핑 사용 가능 여부.
- Kahoot: 무료 플레이어 제한 수치, Open-ended 유형 플랜.
- Nearpod, Pear Deck, MagicSchool, Edpuzzle의 가격·무료 한도. Nearpod의 AI 응답 요약 부재 확정.
- 띵커벨의 서술형 지원과 유료 플랜, 클래스카드의 서술형 기능, 클래스팅 AI의 서술형 분석 방식.
- 교육청 AI 서·논술형 시스템의 영어 교과 적용 여부, 오개념 군집이나 재평가 기능 여부.
- 고교 영어의 AIDT 2026 실제 활용률.
- 한국 내 구글 클래스룸과 패들렛 사용 통계.
- 고교 수업 중 학생 휴대폰 사용 규정 현황.
- 무가입·닉네임 방식이 학습지원 SW 심의 대상에서 빠지는지(법률 해석), 심의 면제 법안 통과 여부.
- 2026 학생부 기재요령의 AI 관련 원문 조항.
- Reddit r/Teachers 등 해외 교사 커뮤니티 원문 의견.
- "1차 → 재평가 연결" 기능이 정말로 시장에 없는지(부재 증명 불가).
