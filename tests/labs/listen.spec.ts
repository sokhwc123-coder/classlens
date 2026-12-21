import { test, expect, type Page } from "@playwright/test";

// 듣기 구멍 지도: 교사 과제 만들기 → 학생 2명 받아쓰기 → 교사 학급 지도
// 헤드리스 브라우저의 음성 합성은 믿을 수 없으므로 '교사가 직접 읽어 주기' 모드로 만든다.

async function makeTeacherReadTask(page: Page) {
  await page.goto("/labs/listen/");
  await page.locator('[data-sample="parcel"]').click();
  await page.getByText("교사가 직접 읽어 주기").click();
  await page.locator("#make").click();
  const link = (await page.locator("#link").textContent())!.trim();
  expect(link).toContain("#t=");
  await expect(page.getByText("링크의 # 뒤에 과제가 담겨 있어 서버에 아무것도 저장되지 않습니다.")).toBeVisible();
  return link;
}

async function studentSubmit(page: Page, link: string, who: string, answer: string) {
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "택배 찾으러 가기" })).toBeVisible();
  await expect(page.getByText("선생님이 읽어 주는 영어를 듣고")).toBeVisible();
  await page.locator("#who").fill(who);
  await page.locator("#answer").fill(answer);
  await page.locator("#submit").click();
  await expect(page.locator("#feedback")).toBeVisible();
  return (await page.locator("#code").textContent())!.trim();
}

test("teacher → two students → class map", async ({ page, context }) => {
  const link = await makeTeacherReadTask(page);

  const s1 = await context.newPage();
  // a, of, the 를 빠뜨림
  const code1 = await studentSubmit(s1, link, "3번",
    "I ordered lot books last week. They arrived at store so I'm going to pick them up after school. Do you want to come with me?");
  expect(code1).toMatch(/^LG1-/);
  await expect(s1.locator("#feedback")).toContainText("29단어 중 26단어");
  await expect(s1.locator("#feedback")).toContainText("다음에 들을 때 · 기능어 약형");

  const s2 = await context.newPage();
  // of, the 를 빠뜨리고 wanna 로 씀
  const code2 = await studentSubmit(s2, link, "1번",
    "I ordered a lot books last week. They arrived at store, so I'm gonna pick them up after school. Do you wanna come with me");
  await expect(s2.locator("#feedback")).toContainText("구어체 줄임말");

  await page.bringToFront();
  await page.getByRole("tab", { name: "학급 결과" }).click();
  const broken = code1.slice(0, -1) + (code1.endsWith("A") ? "B" : "A");
  await page.locator("#paste").fill(`타임스탬프,결과 코드\n2026-12-21 10:01,${code1}\n2026-12-21 10:02,"${code2}"\n아무 의미 없는 글 LG1-xyz\n${code1}\n${broken}`);
  await page.locator("#read").click();

  const stats = page.locator("#stats");
  await expect(stats.locator(".stat", { hasText: "읽은 코드" })).toContainText("2개");
  await expect(stats.locator(".stat", { hasText: "깨진 코드" })).toContainText("1개");
  await expect(stats.locator(".stat", { hasText: "중복" })).toContainText("1개");

  // of, the 는 두 명 모두 놓침 → 100%, 가장 많이 놓친 단어 1위는 of (같으면 앞 단어)
  await expect(page.locator('#heatmap [data-word="of"]')).toHaveAttribute("data-miss", "2");
  await expect(page.locator('#heatmap [data-word="of"]')).toContainText("100%");
  await expect(page.locator('#heatmap [data-word="lot"]')).toContainText("0%");
  await expect(page.locator("#topwords tbody tr").first()).toContainText("of");
  await expect(page.locator("#tagrank .rank-row").first()).toContainText("기능어 약형");
  await expect(page.locator("#suggest")).toContainText("규칙에 따라 만든 제안");
  await expect(page.locator("#students tbody tr").first()).toContainText("1번"); // 번호순

  // 가상 학급
  await page.locator("#demo").click();
  await expect(page.locator(".demo-tag")).toContainText("가상");
  await expect(page.locator(".notice-demo")).toContainText("가상 학생 30명");
  await expect(page.locator("#stats")).toContainText("30명");
});

test("student page fits a phone screen without horizontal scroll", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const teacher = await ctx.newPage();
  const link = await makeTeacherReadTask(teacher);
  const page = await ctx.newPage();
  const noHScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  await page.goto(link);
  expect(await noHScroll()).toBe(true);
  const box = await page.locator("#submit").boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await studentSubmit(page, link, "12번", "I ordered lot of book last week they arrive at the store");
  expect(await noHScroll()).toBe(true);
  await ctx.close();
});
