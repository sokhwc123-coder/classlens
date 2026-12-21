import { test, expect, type Page } from "@playwright/test";

// 근거 지도: 교사 예시 과제 → 학생 2명 제출 → 교사 붙여 넣기 → 2×2 칸 수 확인
const URL = "/labs/evidence/";

async function studentSubmit(page: Page, link: string, who: string, option: number, sentences: number[], conf: string) {
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByLabel("번호 또는 별명").fill(who);
  await page.locator(".em-opt").nth(option).click();
  for (const i of sentences) await page.locator(`button.em-sent[data-i="${i}"]`).click();
  await page.getByRole("button", { name: conf, exact: true }).click();
  await page.getByRole("button", { name: "제출하고 확인하기" }).click();
  const code = (await page.locator("#result-code").textContent())!.trim();
  expect(code).toMatch(/^EM1-[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{4}$/);
  return code;
}

test("teacher sample → two students → class map counts", async ({ page, context }) => {
  await page.goto(URL);
  await page.locator('[data-sample="s1"]').click();
  const link = (await page.locator("#task-link").textContent())!.trim();
  expect(link).toContain("/labs/evidence/#t=");
  await expect(page.getByText("링크의 # 뒤에 과제가 담겨 있어 서버에 아무것도 저장되지 않습니다.")).toBeVisible();

  // 학생 1: 정답(②) + 정답 근거(8번 문장 = 인덱스 7) → 답O근거O
  const s1 = await context.newPage();
  const code1 = await studentSubmit(s1, link, "3번", 1, [7], "확실");
  await expect(s1.getByText("답: 맞음")).toBeVisible();

  // 학생 2: 오답(①) + 통념 문장(1번 = 인덱스 0) → 답X근거X, 함정 설명이 나와야 함
  const s2 = await context.newPage();
  const code2 = await studentSubmit(s2, link, "7번", 0, [0], "찍음");
  await expect(s2.getByText("‘통념 제시’ 문장이에요")).toBeVisible();

  // 교사: 두 코드 + 잡음 붙여 넣기
  await page.getByRole("tab", { name: "학급 결과" }).click();
  await page.locator("#paste").fill(`타임스탬프,결과\n2026,"${code1}"\n아무 말 EM1-zzzz.abcd\n${code2}\n${code2}\n`);
  await page.locator("#run").click();
  await expect(page.locator('[data-stat="read"] b')).toHaveText("2");
  await expect(page.locator('[data-stat="dup"] b')).toHaveText("1");
  await expect(page.locator('[data-stat="bad"] b')).toHaveText("1");
  await expect(page.locator('[data-count="oo"]')).toHaveText("1");
  await expect(page.locator('[data-count="ox"]')).toHaveText("0");
  await expect(page.locator('[data-count="xo"]')).toHaveText("0");
  await expect(page.locator('[data-count="xx"]')).toHaveText("1");
  // 오답 ①을 고른 학생의 근거 = 1번 문장(함정)
  await expect(page.locator('[data-option="0"] .em-link-ev')).toContainText("1번 (1명 중 1명)");
  await expect(page.locator("#rows tbody tr")).toHaveCount(2);
  await expect(page.locator("#rows tbody tr").first()).toContainText("3번");
});

test("virtual class is labelled as 가상", async ({ page }) => {
  await page.goto(URL);
  await page.getByRole("tab", { name: "학급 결과" }).click();
  await page.locator("#demo").click();
  await expect(page.locator(".notice-demo")).toContainText("가상");
  await expect(page.locator(".appbar .demo-tag")).toBeVisible();
  const counts = await Promise.all(["oo", "ox", "xo", "xx"].map((k) => page.locator(`[data-count="${k}"]`).textContent()));
  expect(counts.reduce((s, c) => s + Number(c), 0)).toBe(30);
  await expect(page.locator("#rows tbody tr")).toHaveCount(30);
});

test("student page on a phone has no horizontal scroll", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const teacher = await ctx.newPage();
  await teacher.goto(URL);
  await teacher.locator('[data-sample="s2"]').click();
  const link = (await teacher.locator("#task-link").textContent())!.trim();
  const p = await ctx.newPage();
  await p.goto(link);
  await p.locator(".em-opt").nth(2).click();
  await p.locator('button.em-sent[data-i="3"]').click();
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  expect(sw).toBeLessThanOrEqual(390);
  // 터치 영역 44px 이상
  const hgt = await p.locator("button.em-sent").first().evaluate((el) => el.getBoundingClientRect().height);
  expect(hgt).toBeGreaterThanOrEqual(44);
  await ctx.close();
});
