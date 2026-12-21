import { expect, test } from "@playwright/test";

test("질문 라이브러리: 첫 화면 난이도 타일 → 질문 고르기 → 미리 채운 수업 만들기", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "여기서 시작: 난이도를 고르세요" })).toBeVisible();
  await page.getByRole("link", { name: /핵심/ }).click();
  await expect(page).toHaveURL(/\/library\?level=intermediate/);
  await expect(page.getByRole("heading", { name: "관계대명사의 제한적 용법과 계속적 용법" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "used to와 be used to -ing" })).toHaveCount(0); // 심화 질문은 걸러짐

  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "관계대명사의 제한적 용법과 계속적 용법" }) });
  await card.getByRole("link", { name: /이 질문으로 수업 만들기/ }).click();
  await expect(page).toHaveURL(/\/teacher\/new\?template=relative-restrictive/);
  await expect(page.getByLabel("수업 제목")).toHaveValue("관계대명사의 제한적 용법과 계속적 용법");
  await expect(page.getByRole("textbox", { name: "평가 기준 2" })).toHaveValue(/콤마 있음/);
  await page.getByRole("button", { name: "수업 만들기" }).click();
  await expect(page.getByRole("button", { name: /참여 코드 \d{6}/ })).toBeVisible({ timeout: 15_000 });
});

test("주제 타일과 필터: 가정법 → 2개, 학생 참여 띠는 코드 화면으로 이동", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /CONDITIONALS 가정법/ }).click();
  await expect(page).toHaveURL(/\/library\?topic=conditional/);
  await expect(page.getByText(/^질문 2개 ·/)).toBeVisible();
  await page.getByRole("group", { name: "주제 고르기" }).getByRole("button", { name: "전체" }).click();
  await expect(page.getByText(/^질문 9개/)).toBeVisible();

  await page.goto("/");
  await page.getByLabel(/6자리 참여 코드/).fill("12345");
  await page.getByRole("button", { name: "수업 참여하기" }).click();
  await expect(page.getByText("참여 코드는 6자리 숫자입니다.")).toBeVisible();
  await page.getByLabel(/6자리 참여 코드/).fill("123456");
  await page.getByRole("button", { name: "수업 참여하기" }).click();
  await expect(page).toHaveURL(/\/j\/123456/);
});

test("블라인드 검토: AI 결과를 가리고 교사가 먼저 판단 → 불일치만 비교 → 확정", async ({ page }) => {
  await page.goto("/demo?s=present-perfect");
  await expect(page.getByText(/가상/).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "학생에게 질문 보내기" }).click();
  await page.getByRole("button", { name: /가상 학생 30명 응답 받기/ }).first().click();
  await expect(page.getByText(/30개의 서술형 답변/)).toBeVisible({ timeout: 30_000 });

  await page.getByLabel(/블라인드 검토/).first().check();
  await page.getByRole("button", { name: /분석 (결과 )?보기/ }).first().click();

  await expect(page.getByRole("heading", { name: /AI 결과를 가렸습니다/ })).toBeVisible({ timeout: 30_000 });
  // AI의 판단·패턴·추천은 보이지 않아야 한다
  await expect(page.getByRole("heading", { name: "반복해서 나타난 패턴" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "학급 이해 상태" })).toHaveCount(0);
  await expect(page.getByText(/판단 근거:/)).toHaveCount(0);

  const groups = page.getByRole("group", { name: /답변 판단$/ });
  const n = await groups.count();
  expect(n).toBe(30);
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("button", { name: "개념 이해" }).click();
  await expect(page.getByText("30 / 30 판단함")).toBeVisible();

  // 새로고침해도 블라인드 판단이 유지된다
  await page.reload();
  await expect(page.getByText("30 / 30 판단함")).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: "AI 판단과 비교하기" }).click();
  await expect(page.getByRole("heading", { name: "내 판단과 AI 판단 비교" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "반복해서 나타난 패턴" })).toBeVisible();
  await expect(page.getByText(/같은 패턴의 답변에 서로 다른 판단/)).toHaveCount(0); // 모두 같은 판단이므로 흔들림 없음

  await page.getByRole("button", { name: "내 판단으로 확정", exact: true }).first().click();
  await expect(page.getByText("내 판단으로 확정함").first()).toBeVisible();
  await page.getByRole("button", { name: "AI 판단 채택" }).first().click();
  await expect(page.getByText("AI 판단을 채택함").first()).toBeVisible();
  await expect(page.getByText(/AI 원래 판단/).first()).toBeVisible(); // 확정한 교사 판단이 학생별 목록에 반영됨
});

test("데모 고르기: 관계대명사 수업 → 가상 응답 → 사전 분석 → 패턴 표시", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: /수업을 하나 고르세요/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /데모 시작$/ })).toHaveCount(4);
  await page.getByRole("button", { name: /관계대명사.*데모 시작/ }).click();
  await expect(page).toHaveURL(/\/teacher\/lessons\//, { timeout: 15_000 });
  await expect(page.getByText(/형이 한 명|brother/).first()).toBeVisible();
  await page.getByRole("button", { name: "학생에게 질문 보내기" }).click();
  await page.getByRole("button", { name: /가상 학생 30명 응답 받기/ }).first().click();
  await expect(page.getByText(/30개의 서술형 답변/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /분석 (결과 )?보기/ }).first().click();
  await expect(page.getByText("콤마는 의미 차이가 없다고 봄").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/패턴 카드에서 '콤마는 의미 차이가 없다고 봄'\(6명\)/)).toBeVisible();
});
