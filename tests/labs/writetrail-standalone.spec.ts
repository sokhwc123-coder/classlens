import { expect, test } from "@playwright/test";

// 쓰기 발자국 체험판(standalone/WriteTrail-Demo.html): 서버 없이 가상 학급 → 학생으로 참여·제출 → 교사 리포트까지.
// 먼저 node standalone/write/build.mjs 로 파일을 만들어야 한다.
test("체험판: AI 없이 쓴 가상 학급, 학생 참여부터 제출, 교사 피드백이 학생에게 가기까지", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  const external: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost") && !/^(data|blob):/.test(r.url())) external.push(r.url());
  });
  await page.goto("/standalone/WriteTrail-Demo.html");
  await page.getByRole("button", { name: "가상 학급으로 시작" }).click();
  const t = page.locator("[data-pane=teacher]");
  await t.getByRole("button", { name: /가상 학급 열기/ }).click();
  await expect(t.getByText("가상 학급(24명)")).toBeVisible();

  // 가상 학생 리포트
  await t.getByText("학생 한 명의 과정 재생").click();
  await expect(t.getByRole("heading", { name: /과정 재생/ })).toBeVisible();
  await expect(t.getByText("AI 사용 여부를 판정하지 않습니다").first()).toBeVisible();
  // 미리 써 둔 제출 후 피드백 초안 (보내기 전)
  await expect(t.getByTestId("feedback").getByText("체험용 예시")).toBeVisible();
  await expect(t.getByTestId("feedback-item").first()).toBeVisible();
  await t
    .getByRole("link", { name: /가상 학급\] 교장/ })
    .first()
    .click();

  // 학생으로 참여 (교사 화면의 '새 탭' 링크가 체험판 안의 학생 화면으로 열린다)
  await t.getByText("직접 학생으로 써 보기").click();
  const s = page.locator("[data-pane=student]");
  await s
    .getByLabel(/번호|별명/)
    .first()
    .fill("심사위원");
  await s.getByRole("button", { name: /참여/ }).click();
  await expect(s.getByText("이번 평가는 AI 없이 써요")).toBeVisible();
  await s.getByRole("button", { name: /시작할게요/ }).click();
  await s.locator("textarea").first().fill("독서실 제안. 이유: 조용한 공부 공간");
  await page.waitForTimeout(5500);
  await s
    .getByRole("button", { name: /다음 단계/ })
    .first()
    .click();
  await s.locator("textarea").first().fill("Dear Principal, I want to suggest a reading room. Many students has no quiet place to study.");
  await page.waitForTimeout(5500);
  await s
    .getByRole("button", { name: /다음 단계/ })
    .first()
    .click();
  await expect(s.getByRole("button", { name: /AI 도우미/ })).toHaveCount(0);
  const fa = s.locator("textarea").first();
  await fa.fill((await fa.inputValue()) + " It will help us. Thank you. Sincerely, Judge");
  await page.waitForTimeout(5500);
  await s
    .getByRole("button", { name: /다음 단계/ })
    .first()
    .click();
  await s.getByRole("textbox").last().fill("마지막 문장을 내가 덧붙였다.");
  await s.getByRole("button", { name: /^제출/ }).last().click();
  await s.getByRole("dialog").getByRole("button", { name: /제출/ }).last().click();
  await expect(s.getByText("내가 제출한 글")).toBeVisible();
  await expect(s.getByTestId("my-process")).toBeVisible();

  // 교사 화면에 내 줄과 리포트
  const row = t.locator("tr", { hasText: "심사위원" });
  await expect(row).toBeVisible({ timeout: 10_000 });
  await row.getByRole("link").last().click();
  await t.getByRole("button", { name: "질문 만들기" }).click();
  await expect(t.getByText("규칙 기반").first()).toBeVisible();
  await expect(t.getByText(/Many students has no quiet place/).first()).toBeVisible();
  // 제출 후 피드백: 체험용 규칙 초안 → 교사가 보내면 학생 화면에 나타난다
  const fb = t.getByTestId("feedback");
  await fb.getByRole("button", { name: "피드백 초안 만들기" }).click();
  await expect(fb.getByText("Many students has", { exact: true }).first()).toBeVisible();
  await fb.getByRole("button", { name: /학생에게 보내기/ }).click();
  await expect(fb.getByText(/학생에게 보냄/)).toBeVisible();
  await expect(s.getByTestId("my-feedback").getByText("Many students has", { exact: false })).toBeVisible({ timeout: 15_000 });

  // 새로고침해도 이 브라우저에 남는다
  await page.reload();
  await expect(page.locator("[data-pane=teacher]").getByText("심사위원").first()).toBeVisible();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});
