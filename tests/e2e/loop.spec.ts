import { expect, test, type Browser, type Page } from "@playwright/test";

const SHOTS = process.env.E2E_SHOTS ?? "test-results/screens";

async function studentJoin(browser: Browser, code: string, nickname: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ko-KR" });
  const page = await ctx.newPage();
  await page.goto(`/j/${code}`);
  await page.getByLabel("이름 또는 별명").fill(nickname);
  await page.getByRole("button", { name: "수업 참여하기" }).click();
  await expect(page).toHaveURL(/\/play/);
  return page;
}

async function answer(page: Page, text: string) {
  await page.getByPlaceholder("자신의 말로 설명해 보세요.").fill(text);
  const conf = page.getByRole("button", { name: "조금 헷갈려요" });
  if (await conf.count()) await conf.click();
  await page.getByRole("button", { name: /제출하기/ }).click();
  await expect(page.getByText(/제출했어요|제출한 답변/)).toBeVisible();
}

test("교사-학생 전체 순환: 수업 생성 → 참여 → 응답 → 분석 → 교사 수정 → 재평가 → 비교", async ({ page, browser }) => {
  // 1. 교사: 수업 만들기
  await page.goto("/teacher/new");
  await page.getByRole("button", { name: /예시로 채우기/ }).click();
  await page.getByRole("button", { name: "수업 만들기" }).click();
  await expect(page).toHaveURL(/\/teacher\/lessons\//);
  await expect(page).not.toHaveURL(/#k=/); // 관리 키는 주소창에서 지워진다
  const codeBtn = page.getByRole("button", { name: /참여 코드 \d{6}/ });
  await expect(codeBtn).toBeVisible();
  const code = (await codeBtn.getAttribute("aria-label"))!.match(/\d{6}/)![0];
  await page.screenshot({ path: `${SHOTS}/01-teacher-created.png`, fullPage: true });

  // 2. 학생 2명 참여 (질문 보내기 전)
  const s1 = await studentJoin(browser, code, "7번");
  const s2 = await studentJoin(browser, code, "하늘");
  await expect(s1.getByText(/질문을 보내면/)).toBeVisible();
  await s1.screenshot({ path: `${SHOTS}/02-student-waiting.png` });

  // 3. 교사: 질문 보내기
  await page.getByRole("button", { name: "학생에게 질문 보내기" }).click();
  await expect(s1.getByPlaceholder("자신의 말로 설명해 보세요.")).toBeVisible({ timeout: 15_000 });
  await s1.screenshot({ path: `${SHOTS}/03-student-question.png` });

  // 4. 학생 응답
  await answer(s1, "A는 끝난 과거이고 B는 지금까지 런던에 살고 있다는 뜻이에요");
  await answer(s2, "두 문장은 같은 뜻이에요. 그냥 have가 붙었을 뿐");
  await s1.screenshot({ path: `${SHOTS}/04-student-submitted.png` });
  // 새로고침해도 제출 상태 유지
  await s2.reload();
  await expect(s2.getByText(/제출한 답변|제출했어요/)).toBeVisible();

  // 5. 교사: 응답 수신 확인 → 분석
  await expect(page.getByText("7번").first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `${SHOTS}/05-teacher-live.png`, fullPage: true });
  await page.getByRole("button", { name: "응답 마감하고 AI 분석" }).click();
  await expect(page.getByRole("button", { name: "재평가 만들기" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/테스트용 규칙 기반 분석/).first()).toBeVisible(); // 출처 표시
  await page.screenshot({ path: `${SHOTS}/06-teacher-analysis.png`, fullPage: true });

  // 학생 화면: 마감 안내, 분석 결과는 보이지 않음
  await expect(s1.getByText(/마감/).first()).toBeVisible({ timeout: 15_000 });
  await expect(s1.getByText(/오개념/)).toHaveCount(0);

  // 6. 교사 수정
  const sel = page.getByLabel("하늘 분류 수정");
  await sel.selectOption("partial");
  await expect(page.getByText(/AI 원래 판단/).first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("하늘 분류 수정")).toHaveValue("partial");

  // 7. 재평가
  await page.getByRole("button", { name: "재평가 만들기" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel("1차 결과에 따라 학생별로 다르게 주기")).toBeChecked();
  await page.screenshot({ path: `${SHOTS}/07-reassess-modal.png` });
  await page.getByRole("button", { name: "재평가 학생에게 보내기" }).click();
  await expect(s1.getByPlaceholder("자신의 말로 설명해 보세요.")).toBeVisible({ timeout: 15_000 });
  // 학생별 재평가: 1차 '개념 이해'(7번)는 도전 과제, 교사가 '부분 이해'로 고친 하늘은 기본 질문
  await expect(s1.getByText(/도전 과제:/)).toBeVisible();
  await expect(s2.getByText(/도전 과제:|생각할 거리:/)).toHaveCount(0);
  await s1.screenshot({ path: `${SHOTS}/07b-student-personal.png` });
  await answer(s1, "B는 지금도 병원에서 일하고 있어서 B를 골라요");
  await answer(s2, "B는 지금까지 계속 일하는 중이에요. 그래서 B");

  await expect(page.getByText("2명").first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "응답 마감하고 AI 분석" }).click();
  // 8. 비교 화면
  await expect(page.getByRole("heading", { name: /무엇이 달라졌나/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("하늘").first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/08-comparison.png`, fullPage: true });
});

test("데모 모드: 가상 데이터 표시와 사전 계산 결과", async ({ page }) => {
  await page.goto("/");
  await page.screenshot({ path: `${SHOTS}/10-landing.png`, fullPage: true });
  await page.goto("/demo?s=present-perfect");
  await expect(page).toHaveURL(/\/teacher\/lessons\/.*tour=1/, { timeout: 30_000 });
  await expect(page.getByText(/가상/).first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/11-demo-start.png`, fullPage: true });
  await page.getByRole("button", { name: "학생에게 질문 보내기" }).click();
  await page.getByRole("button", { name: /가상 학생 30명 응답 받기/ }).first().click();
  await expect(page.getByText(/30개의 서술형 답변/)).toBeVisible({ timeout: 30_000 }); // 30명 모두 도착하면 다음 안내로 넘어감
  await page.getByRole("button", { name: /분석 결과 보기/ }).first().click();
  await expect(page.getByText(/사전 작성된 예시 분석/).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/두 문장의 의미가 같다/).first()).toBeVisible();
  await expect(page.getByText("해당 답변 0개 보기 →")).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/12-demo-analysis.png`, fullPage: true });
});

test("데모: 가상 응답이 다 오기 전에 분석해도 빈 패턴·틀린 숫자가 표시되지 않는다", async ({ page }) => {
  await page.goto("/demo?s=present-perfect");
  await expect(page).toHaveURL(/tour=1/, { timeout: 30_000 });
  await page.getByRole("button", { name: "학생에게 질문 보내기" }).click();
  await page.getByRole("button", { name: /가상 학생 30명 응답 받기/ }).click();
  await expect(page.getByText(/[1-9]\d* \/ [1-9]\d*명/).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /응답 마감하고 분석 결과 보기/ }).click();
  await expect(page.getByText(/사전 작성된 예시 분석/).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("해당 답변 0개 보기 →")).toHaveCount(0);
  await expect(page.getByText(/지금까지 받은 답변 \d+개 기준/)).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText(/질문이 열려 있을 때만/)).toHaveCount(0); // 스트리밍이 조용히 멈춤
});
