import { test, expect, type Page } from "@playwright/test";

// 문장 해부실: 교사가 예시 과제/직접 만든 과제 → 학생이 해부 → 교사 학급 지도
const SHOTS = process.env.SURGERY_SHOTS; // 스크린숏 저장 폴더(선택)

async function tapWord(page: Page, scope: string, word: string, nth = 0) {
  await page.locator(`${scope} .tok`).filter({ hasText: new RegExp(`^\\W*${word}\\W*$`) }).nth(nth).click();
}

async function teacherSampleLink(page: Page) {
  await page.goto("/labs/surgery/");
  await page.getByRole("button", { name: "고1 예시 5문장 불러오기" }).click();
  await page.getByRole("button", { name: "학생용 링크 만들기" }).click();
  await expect(page.getByText("링크의 # 뒤에 과제가 담겨 있어 서버에 아무것도 저장되지 않습니다.")).toBeVisible();
  const link = (await page.getByTestId("link").textContent())!.trim();
  expect(link).toContain("#t=");
  return link;
}

/** 현재 문장: 본동사 단어들 → 확인 → 주어 단어 → 확인 */
async function answer(page: Page, verbs: string[], subject: string) {
  for (const v of verbs) await tapWord(page, '[data-testid="tokens"]', v);
  await page.getByRole("button", { name: "확인" }).click();
  await tapWord(page, '[data-testid="tokens"]', subject);
  await page.getByRole("button", { name: "확인" }).click();
  await expect(page.getByRole("heading", { name: "해부 결과" })).toBeVisible();
}

test("teacher samples → student operates → class map shows the diagnosis", async ({ page, context }) => {
  const link = await teacherSampleLink(page);

  const s = await context.newPage();
  await s.goto(link);
  await expect(s.getByRole("heading", { name: "고1 긴 문장 해부 연습" })).toBeVisible();
  await s.locator("#who").fill("7번");
  await s.getByRole("button", { name: "시작하기" }).click();

  // 1번: 관계절 속 동사 live 를 본동사로 누름
  await expect(s.getByText("1단계 · 본동사를 누르세요")).toBeVisible();
  await answer(s, ["live"], "students");
  await expect(s.getByTestId("diag-v")).toContainText("관계절 속 동사를 본동사로 봄");
  await expect(s.getByTestId("anatomy")).toContainText("관계절");
  await expect(s.locator(".anat .at-mine")).toContainText("live");
  await expect(s.locator(".anat .at-v")).toContainText("arrive");
  if (SHOTS) await s.screenshot({ path: `${SHOTS}/surgery-student-anatomy.png`, fullPage: true });
  await s.getByRole("button", { name: "다음 문장" }).click();

  // 2번: has 만 고름(일부) + 주어 Reading
  await answer(s, ["has"], "Reading");
  await expect(s.getByTestId("diag-v")).toContainText("일부만");
  await s.getByRole("button", { name: "다음 문장" }).click();
  // 3번: The number of students — students 를 주어로
  await answer(s, ["has", "doubled"], "students");
  await expect(s.getByTestId("diag-s")).toContainText("전치사구 속 명사를 주어로 봄");
  await s.getByRole("button", { name: "다음 문장" }).click();
  await answer(s, ["made"], "letter");
  await s.getByRole("button", { name: "다음 문장" }).click();
  await answer(s, ["is"], "It");
  await s.getByRole("button", { name: "결과 코드 받기" }).click();
  await expect(s.getByText("다시 볼 문장")).toBeVisible();
  const code = (await s.getByTestId("code").textContent())!.trim();
  expect(code).toMatch(/^SS1-/);
  await expect(s.getByText("선생님이 알려 준 곳(구글 폼·클래스룸 댓글 등)에 붙여 넣으세요.")).toBeVisible();

  await page.bringToFront();
  await page.getByRole("tab", { name: "학급 결과" }).click();
  await expect(page.locator("#tasklink")).toHaveValue(link);
  await page.locator("#paste").fill(`타임스탬프,코드\n2026-12-21 10:00,"${code}"\n아무 글 SS1-abc.defg\n${code}`);
  await page.getByRole("button", { name: "결과 보기" }).click();
  const counts = page.getByTestId("counts");
  await expect(counts).toContainText("1읽은 코드");
  await expect(counts).toContainText("1깨진 코드");
  await expect(counts).toContainText("1중복");
  await expect(page.getByTestId("misconceptions")).toContainText("관계절 속 동사를 본동사로 봄");
  await expect(page.getByTestId("misconceptions")).toContainText("전치사구 속 명사를 주어로 봄");
  await expect(page.getByText("규칙에 따라 만든 제안")).toBeVisible();
  await expect(page.getByTestId("heat-0")).toContainText("100%");
  await expect(page.getByTestId("students")).toContainText("7번");
  await expect(page.getByText("가상 학급 예시")).toHaveCount(0);

  // 가상 학급
  await page.getByRole("button", { name: "가상 학급 30명으로 미리 보기" }).click();
  await expect(page.getByText("가상 학급 예시")).toBeVisible();
  await expect(page.getByText("지어낸 가상 학생 30명")).toBeVisible();
  await expect(page.getByRole("heading", { name: "학급 지도 (가상 학급)" })).toBeVisible();
  await expect(page.getByTestId("students").locator("tbody tr")).toHaveCount(30);
  await expect(page.getByTestId("students").locator("tbody tr").first()).toContainText("가상01");
  if (SHOTS) {
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.screenshot({ path: `${SHOTS}/surgery-teacher-classmap.png`, fullPage: true });
  }
});

test("teacher builds a one-sentence task by tapping; other-task codes are excluded", async ({ page, context }) => {
  await page.goto("/labs/surgery/");
  await page.locator("#s0").fill("The girl standing by the door is my sister.");
  await page.getByRole("button", { name: "단어로 나누기" }).click();
  const item = '[data-testid="item-0"]';
  await tapWord(page, item, "is");
  await page.getByRole("button", { name: "주어 핵심어 표시" }).click();
  await tapWord(page, item, "girl");
  await page.getByRole("button", { name: "묶음 표시(선택)" }).click();
  await page.getByRole("combobox", { name: "묶음 종류" }).selectOption("part");
  await tapWord(page, item, "standing");
  await tapWord(page, item, "door");
  await expect(page.locator(`${item} .span-list`)).toContainText("분사구");
  await page.getByRole("button", { name: "학생용 링크 만들기" }).click();
  const link = (await page.getByTestId("link").textContent())!.trim();

  const s = await context.newPage();
  await s.goto(link);
  await s.locator("#who").fill("2번");
  await s.getByRole("button", { name: "시작하기" }).click();
  await answer(s, ["standing"], "door");
  await expect(s.getByTestId("diag-v")).toContainText("분사(준동사)를 본동사로 봄");
  await expect(s.getByTestId("diag-s")).toContainText("동사 바로 앞 명사를 주어로 봄");
  await s.getByRole("button", { name: "결과 코드 받기" }).click();
  const code = (await s.getByTestId("code").textContent())!.trim();

  // 예시 과제에서 나온 코드(다른 과제)를 섞어도 빠진다
  const other = await context.newPage();
  const sampleLink = await teacherSampleLink(other);
  await other.goto(sampleLink);
  await other.locator("#who").fill("9번");
  await other.getByRole("button", { name: "시작하기" }).click();
  for (const [v, subj] of [[["arrive"], "students"], [["has", "improved"], "Reading"], [["has", "doubled"], "number"], [["made"], "letter"], [["is"], "It"]] as [string[], string][]) {
    await answer(other, v, subj);
    await other.locator("main button.btn").last().click();
  }
  const otherCode = (await other.getByTestId("code").textContent())!.trim();
  await other.close();

  await page.bringToFront();
  await page.getByRole("tab", { name: "학급 결과" }).click();
  await page.locator("#tasklink").fill(link);
  await page.locator("#paste").fill(`${code}\n${otherCode}`);
  await page.getByRole("button", { name: "결과 보기" }).click();
  await expect(page.getByTestId("counts")).toContainText("1읽은 코드");
  await expect(page.getByText("다른 과제의 코드 1개는 뺐습니다.")).toBeVisible();
  await expect(page.getByTestId("misconceptions")).toContainText("분사(준동사)를 본동사로 봄");
});

test("student page on a phone: no horizontal scroll, tokens are big enough", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, baseURL });
  const t = await ctx.newPage();
  const link = await teacherSampleLink(t);
  const p = await ctx.newPage();
  await p.goto(link);
  await p.locator("#who").fill("12번");
  await p.getByRole("button", { name: "시작하기" }).click();
  const noScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await noScroll()).toBe(true);
  const boxes = await p.locator('[data-testid="tokens"] .tok').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.width, r.height]));
  expect(boxes.length).toBe(10);
  for (const [w, hgt] of boxes) { expect(w).toBeGreaterThanOrEqual(44); expect(hgt).toBeGreaterThanOrEqual(44); }
  await p.locator('[data-testid="tokens"] .tok').filter({ hasText: "live" }).tap();
  await expect(p.locator('[data-testid="tokens"] .tok.sel')).toHaveCount(1);
  await p.getByRole("button", { name: "확인" }).tap();
  await p.locator('[data-testid="tokens"] .tok').filter({ hasText: "school" }).tap();
  await p.getByRole("button", { name: "확인" }).tap();
  await expect(p.getByTestId("anatomy")).toBeVisible();
  expect(await noScroll()).toBe(true);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/surgery-student-mobile.png`, fullPage: true });
  await ctx.close();
});
