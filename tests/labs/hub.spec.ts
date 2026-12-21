import { test, expect } from "@playwright/test";

test("Labs 첫 화면에서 세 도구로 이동", async ({ page }) => {
  for (const [name, title] of [["듣기 구멍 지도", "듣기 구멍 지도"], ["근거 지도", "근거 지도"], ["문장 해부실", "문장 해부실"]]) {
    await page.goto("/labs/");
    await page.locator("article", { has: page.getByRole("heading", { name }) }).getByRole("link", { name: "열기" }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  }
});
