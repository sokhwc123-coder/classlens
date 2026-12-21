import { defineConfig, devices } from "@playwright/test";

// ClassLens Labs (labs/) 브라우저 테스트. Next 서버 없이 정적 파일만 띄운다.
const PORT = Number(process.env.LABS_PORT ?? 3230);

export default defineConfig({
  testDir: "tests/labs",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "ko-KR", trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } }],
  webServer: {
    command: `node scripts/serve-static.mjs ${PORT}`,
    url: `http://localhost:${PORT}/labs/`,
    reuseExistingServer: false,
    timeout: 20_000,
  },
});
