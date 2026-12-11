// 교사가 '예시로 채우기'로 바로 쓸 수 있는 질문 템플릿 (클라이언트·서버 공용)

export interface LessonTemplate {
  id: string;
  label: string;
  title: string;
  subject: string;
  gradeLabel: string;
  learningGoal: string;
  prompt: string;
  criteria: string[];
  expectedMisconceptions: string[];
  reassessment: { prompt: string; criteria: string[] };
}

export const PRESENT_PERFECT: LessonTemplate = {
  id: "present-perfect",
  label: "고1 영어 · 현재완료 vs 단순과거",
  title: "현재완료와 단순과거의 의미 차이",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "현재완료와 단순과거의 의미 차이를 과거와 현재의 관계를 중심으로 설명하고, 상황에 맞는 형태를 고를 수 있다.",
  prompt:
    "A. I lived in London for three years.\nB. I have lived in London for three years.\n\n두 문장의 의미 차이를 자신의 말로 설명하세요. (한국어 또는 영어로 써도 됩니다)",
  criteria: [
    "단순과거(A)가 지금과 분리된 과거의 일정 기간을 나타낸다는 점을 설명한다.",
    "현재완료(B)가 이 맥락에서 과거부터 지금까지 이어지는 거주 상황으로 해석될 수 있음을 설명한다.",
    "두 문장의 의미 차이를 과거와 현재의 관계를 중심으로 설명한다.",
  ],
  expectedMisconceptions: [
    "두 문장의 의미가 같고 형태만 다르다고 생각함",
    "현재완료를 미래(앞으로 ~할 것)로 해석함",
    "현재완료를 더 오래된 과거 또는 '완전히 끝난 일'로 이해함",
    "의미 대신 have+p.p. 형태만 설명함",
  ],
  reassessment: {
    prompt:
      "A. She worked at the hospital for five years.\nB. She has worked at the hospital for five years.\n\n① 두 문장의 의미 차이를 설명하세요. 과거와 현재의 관계에 주목하세요.\n② 그녀가 지금도 그 병원에서 일하고 있다면 어느 문장이 알맞은가요? 이유도 쓰세요.",
    criteria: [
      "단순과거(A)가 지금과 분리된 과거의 근무 기간을 나타낸다는 점을 설명한다.",
      "현재완료(B)가 과거부터 지금까지 이어지는 근무 상황을 나타낸다는 점을 설명한다.",
      "지금도 일하는 상황에 B를 고르고, 그 이유를 과거와 현재의 연결로 설명한다.",
    ],
  },
};

export const TEMPLATES: LessonTemplate[] = [PRESENT_PERFECT];
