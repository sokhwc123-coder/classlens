import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// 쓰기 발자국 교사 화면 E2E. 학생 쪽은 API 로 흉내 낸다 (학생 화면은 별도 테스트).
const SHOTS = process.env.WT_SHOTS ?? "test-results/wt";

async function studentApi(request: APIRequestContext, code: string, nickname: string) {
  const j = await request.post("/api/write/join", { data: { code, nickname } });
  expect(j.status(), await j.text()).toBe(201);
  const { token } = (await j.json()) as { token: string };
  const headers = { "x-participant-token": token };
  const c = await request.post("/api/write/me/consent", { headers, data: {} });
  expect(c.ok(), await c.text()).toBeTruthy();
  return {
    async sync(body: unknown) {
      const r = await request.post("/api/write/me/sync", { headers, data: body });
      expect(r.ok(), await r.text()).toBeTruthy();
    },
    async submit(reflection: string) {
      const r = await request.post("/api/write/me/submit", { headers, data: { reflection } });
      expect(r.ok(), await r.text()).toBeTruthy();
    },
  };
}

async function openNextStage(page: Page, n: number) {
  await page.getByRole("button", { name: new RegExp(`다음 단계 열기: ${n}`) }).click();
  await expect(page.getByRole("button", { name: new RegExp(`다음 단계 열기: ${n + 1}`) }).or(page.getByRole("button", { name: "마감" }))).toBeVisible();
  if (n < 4) await expect(page.getByRole("button", { name: new RegExp(`다음 단계 열기: ${n + 1}`) })).toBeVisible();
}

test("교사: 예시로 과제 만들기 → 공유 → 시작 → 학생 진행 → 리포트(재생·구술·채점) → 요약", async ({ page, request }) => {
  await page.goto("/write/new");
  // 고1 예시 하나 고르기
  const tpl = page.locator("button[aria-pressed]").nth(1);
  await expect(tpl).toBeVisible();
  await tpl.click();
  await expect(page.locator("#title")).not.toHaveValue("");
  // 기본은 'AI 없이'. 프리셋을 바꿔 보고, 직접 설정에서 고쳐쓰기 단계에 '질문으로만' 추가 + 붙여넣기 허용
  await expect(page.getByRole("radio", { name: /AI 없이 \(기본\)/ })).toBeChecked();
  await expect(page.getByText("AI 도움 없이 혼자 씁니다.").first()).toBeVisible();
  await expect(page.getByTestId("device-checklist")).toContainText("학교 기기로");
  await page.getByRole("radio", { name: /사전처럼 단어 찾기만/ }).check();
  await expect(page.getByText(/'단어 찾기' 도움을 3번까지/)).toBeVisible();
  await page.getByRole("radio", { name: /직접 설정/ }).check();
  const box = page.getByLabel("고쳐쓰기 단계 질문으로만");
  const before = await box.isChecked();
  await box.click();
  expect(await box.isChecked()).toBe(!before);
  await page.getByRole("radio", { name: /허용하고 기록/ }).check();
  await expect(page.getByText("붙여 넣을 수 있지만, 붙여 넣은 양과 시점이 기록됩니다.")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/01-new-policy.png`, fullPage: true });
  await page.getByRole("radio", { name: /막기/ }).check();

  await page.getByRole("button", { name: "과제 만들기" }).click();
  await expect(page).toHaveURL(/\/write\/teacher\/[^/?]+/);
  const code = (await page.getByTestId("share-code").textContent())!.replace(/\s/g, "");
  expect(code).toMatch(/^\d{6}$/);
  await page.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByTestId("share-code")).toBeHidden();

  // 학생 참여 (시작 전에도 참여 가능)
  const s = await studentApi(request, code, "7번");
  await expect(page.getByTestId("student-row")).toHaveCount(1, { timeout: 15_000 });

  await page.getByRole("button", { name: "시작" }).click();
  await expect(page.getByRole("button", { name: /다음 단계 열기: 2/ })).toBeVisible();

  await s.sync({ stage: 1, planText: "school lunch, more time", snapshot: { tMs: 500, text: "school lunch, more time" } });
  await openNextStage(page, 2);
  await s.sync({ stage: 2, draftText: "Dear Principal,", snapshot: { tMs: 1000, text: "Dear Principal," } });
  await s.sync({
    stage: 2,
    draftText: "Dear Principal, I want longer lunch time. Because we are hungry.",
    snapshot: { tMs: 2000, text: "Dear Principal, I want longer lunch time. Because we are hungry." },
    events: [{ tMs: 1500, data: { kind: "paste_blocked", chars: 120 } }],
  });
  await openNextStage(page, 3);
  const final = "Dear Principal, I would like a longer lunch break. We are often hungry and tired in the afternoon. Thank you for reading.";
  await s.sync({ stage: 3, finalText: final, snapshot: { tMs: 3000, text: final } });
  await page.getByRole("button", { name: /다음 단계 열기: 4/ }).click();
  await expect(page.getByRole("button", { name: /다음 단계 열기/ })).toHaveCount(0);
  await s.submit("I fixed my sentences myself.");

  await expect(page.getByText("제출함").first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `${SHOTS}/02-dashboard-live.png`, fullPage: true });

  // 리포트
  await page.getByRole("link", { name: "7번 과정 리포트" }).click();
  await expect(page.getByTestId("report-name")).toContainText("7번");
  await expect(page.getByText(/AI 사용 여부를 판정하지 않습니다/).first()).toBeVisible();
  const time = page.getByTestId("replay-time");
  const end = await time.textContent();
  await page.getByTestId("replay-slider").fill("0");
  await expect(time).not.toHaveText(end!);
  await expect(page.getByTestId("replay-text")).toContainText("school lunch");

  await page.getByRole("button", { name: "질문 만들기" }).click();
  await expect(page.getByTestId("viva-q").first()).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("viva-q").first().getByRole("button", { name: "설명함" }).click();
  await expect(page.getByText(/저장됨/).first()).toBeVisible();

  // 제출 후 피드백 초안 (테스트 서버는 mock)
  const fbp = page.getByTestId("feedback");
  await fbp.getByRole("button", { name: "피드백 초안 만들기" }).click();
  await expect(fbp.getByRole("button", { name: /학생에게 보내기/ })).toBeVisible({ timeout: 30_000 });
  await expect(fbp.getByText("테스트용 (AI 아님)")).toBeVisible();

  const rubric = page.getByTestId("rubric");
  const groups = rubric.locator("fieldset");
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("radio").first().check();
  await rubric.getByRole("button", { name: "채점 저장" }).click();
  await expect(rubric.getByText(/저장됨/)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/03-report.png`, fullPage: true });

  // 요약
  await page.getByRole("link", { name: /← / }).first().click();
  await page.getByRole("tab", { name: "학급 요약" }).click();
  const sum = page.getByTestId("summary");
  await expect(sum.getByText("다음 수업 지도 포인트")).toBeVisible();
  await expect(sum.getByText("규칙에 따라 만든 제안 · AI 판단 아님")).toBeVisible();
  await expect(sum.getByText("루브릭 채점 분포")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/04-summary.png`, fullPage: true });

  // 프로젝터 화면: 코드·단계만, 학생 이름 없음
  const present = await page.context().newPage();
  await present.goto(page.url().replace(/\?.*$/, "") + "/present");
  await expect(present.getByTestId("present-code")).toContainText(code.slice(0, 3));
  await expect(present.getByText("7번")).toHaveCount(0);
  await present.screenshot({ path: `${SHOTS}/05-present.png` });
});

test("가상 학급: 배너 → 24명 → 확인 지점 학생 리포트 → 재생으로 이동", async ({ page }) => {
  await page.goto("/write/demo");
  await page.getByRole("button", { name: /가상 학급 열기/ }).click();
  await expect(page.getByTestId("demo-banner")).toContainText("가상");
  await expect(page.getByTestId("student-row")).toHaveCount(24, { timeout: 20_000 });
  await page.screenshot({ path: `${SHOTS}/06-demo-dashboard.png`, fullPage: true });

  await page
    .getByTestId("demo-tour")
    .getByRole("link", { name: /확인 지점이 있는 학생/ })
    .click();
  await expect(page.getByTestId("checkpoints")).toBeVisible();
  const time = page.getByTestId("replay-time");
  const end = await time.textContent();
  await page.getByTestId("checkpoints").getByRole("button", { name: "재생에서 보기" }).first().click();
  await expect(time).not.toHaveText(end!);
  // AI 없이 쓴 반: 쓰는 중 AI 없음, 제출 후 피드백 초안(체험용 예시)을 교사가 빼고 보낸다
  await expect(page.getByTestId("ai-log")).toContainText("AI 없이");
  const fb = page.getByTestId("feedback");
  await expect(fb.getByText("체험용 예시")).toBeVisible();
  const n = await fb.getByTestId("feedback-item").count();
  expect(n).toBeGreaterThan(0);
  await fb.getByTestId("feedback-item").first().getByRole("button", { name: "빼기" }).click();
  await expect(fb.getByTestId("feedback-item")).toHaveCount(n - 1);
  await fb.getByRole("button", { name: /학생에게 보내기/ }).click();
  await expect(fb.getByText(/학생에게 보냄/)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/07-demo-report.png`, fullPage: true });
});
