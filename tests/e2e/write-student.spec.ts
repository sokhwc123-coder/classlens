import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { GUIDED_AI_POLICY as DEFAULT_POLICY, NO_AI_POLICY } from "../../src/lib/write/policy";
import { DEFAULT_RUBRIC } from "../../src/lib/write/templates";

// 쓰기 발자국 학생 흐름: 소개 → 참여 → 동의 → 대기 → 단계별 쓰기 → 붙여넣기 차단 → 기록 저장 → AI 도우미(mock) → 점검·제출 → 읽기 전용
const SHOTS = process.env.WT_SHOTS ?? "test-results/wt";

async function createTask(request: APIRequestContext) {
  const res = await request.post("/api/write/tasks", {
    data: {
      title: "학교에 바라는 점 (E2E)",
      prompt: "Write an email to your principal about one change you want at school. Give two reasons.\n교장 선생님께 바라는 점 하나와 이유 두 가지를 쓰세요.",
      gradeLabel: "고등학교 1학년",
      minWords: 30,
      maxWords: 120,
      timeLimitMin: 35,
      rubric: DEFAULT_RUBRIC,
      policy: DEFAULT_POLICY,
    },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const j = (await res.json()) as { task: { id: string; joinCode: string }; teacherKey: string };
  return { id: j.task.id, code: j.task.joinCode, key: j.teacherKey };
}

async function patchTask(request: APIRequestContext, t: { id: string; key: string }, body: Record<string, unknown>) {
  const res = await request.patch(`/api/write/tasks/${t.id}`, { data: body, headers: { "x-teacher-key": t.key } });
  expect(res.ok(), await res.text()).toBeTruthy();
}

async function pasteInto(page: Page, selector: string, text: string) {
  await page.locator(selector).evaluate((el, t) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", t);
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, text);
}

async function noHorizontalScroll(page: Page) {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(sw, "가로 스크롤이 생기면 안 됨").toBeLessThanOrEqual(cw);
}

test("소개 페이지", async ({ page }) => {
  await page.goto("/write");
  await expect(page.getByRole("heading", { level: 1, name: "AI를 의심하는 대신, 과정을 보이게" })).toBeVisible();
  await expect(page.getByRole("link", { name: /체험하기 \(가상 학급\)/ }).first()).toHaveAttribute("href", "/write/demo");
  await expect(page.getByRole("link", { name: "학생으로 참여" }).first()).toHaveAttribute("href", "/write/join");
  await page.screenshot({ path: `${SHOTS}/00-landing.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalScroll(page);
  await page.screenshot({ path: `${SHOTS}/00-landing-phone.png`, fullPage: true });
});

test("학생 흐름: 참여 → 동의 → 쓰기 → 붙여넣기 차단 → 저장 → AI 도우미 → 제출", async ({ page, request, browser }) => {
  test.setTimeout(180_000);
  const t = await createTask(request);

  // 1. 참여 (QR 주소처럼 코드가 채워짐)
  await page.goto(`/write/join?code=${t.code}`);
  await expect(page.getByLabel("참여 코드")).toHaveValue(t.code);
  await page.getByLabel("번호 또는 별명").fill("7번");
  await page.getByRole("button", { name: "참여하기" }).click();
  await expect(page).toHaveURL(/\/write\/s/);

  // 2. 동의
  await expect(page.getByRole("heading", { name: "시작하기 전에 읽어 주세요" })).toBeVisible();
  await expect(page.getByText("카메라, 마이크")).toBeVisible();
  await expect(page.getByText("대신 써 주기").first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/01-consent.png`, fullPage: true });
  await page.getByRole("button", { name: "알겠어요, 시작할게요" }).click();

  // 3. 대기 → 교사가 시작
  await expect(page.getByText("선생님이 시작하면 열립니다")).toBeVisible();
  await patchTask(request, t, { status: "open" });
  const plan = page.getByLabel("구상 메모");
  await expect(plan).toBeVisible({ timeout: 15_000 });
  await expect(plan).toHaveAttribute("spellcheck", "false");

  // 4. 구상 + AI 단어 찾기 (mock)
  await plan.fill("교복 대신 체육복 등교. 이유1 편하다 이유2 활동");
  await page.getByRole("button", { name: "단어 찾기" }).click();
  await page.getByLabel("찾고 싶은 뜻 (한국어)").fill("불편한");
  await page.getByRole("button", { name: "단어 후보 찾기" }).click();
  await expect(page.getByRole("heading", { name: "받은 도움" })).toBeVisible();
  await expect(page.getByText("체험용 예시 응답 (AI 아님)").first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/02-stage1-words.png`, fullPage: true });

  // 5. 교사가 초안 단계를 열면 다음 단계로
  await expect(page.getByRole("button", { name: "다음 단계로" })).toBeDisabled();
  await patchTask(request, t, { currentStage: 4 });
  await expect(page.getByRole("button", { name: "다음 단계로" })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole("button", { name: "다음 단계로" }).click();

  const draft = page.getByLabel("초안 (영어)");
  await expect(draft).toBeVisible();
  await draft.click();
  await page.keyboard.type("Dear Principal, I want to wear PE uniform to school. First it is more comfortable. Second we can move a lot in break time. ");

  // 6. 붙여넣기 차단
  await pasteInto(page, "#wt-draft", "This text was copied from somewhere else and should be blocked.");
  await expect(page.getByText("이 평가에서는 붙여넣기를 쓰지 않아요. 직접 써 주세요.")).toBeVisible();
  await expect(draft).not.toHaveValue(/copied from somewhere/);

  // 7. 저장(스냅숏·사건) 확인
  await expect(page.getByTestId("save-status")).toHaveText(/저장됨/, { timeout: 15_000 });
  await page.screenshot({ path: `${SHOTS}/03-stage2-desktop.png`, fullPage: true });
  const sess = await page.evaluate(() => JSON.parse(localStorage.getItem("writetrail:student:v1") ?? "null") as { studentId: string; token: string });
  type Report = { snapshots: { text: string }[]; events: { data: { kind: string } }[] };
  const getReport = async () => {
    const rep = await request.get(`/api/write/tasks/${t.id}/students/${sess.studentId}`, { headers: { "x-teacher-key": t.key } });
    expect(rep.ok()).toBeTruthy();
    return (await rep.json()) as Report;
  };
  // 다음 저장 주기(5초)에 붙여넣기 시도·단계 이동·스냅숏이 서버에 도착
  await expect
    .poll(
      async () => {
        const r = await getReport();
        return r.snapshots.length > 0 && r.events.some((e) => e.data.kind === "paste_blocked") && r.events.some((e) => e.data.kind === "stage");
      },
      { timeout: 20_000 },
    )
    .toBeTruthy();
  const report = await getReport();
  expect(report.snapshots.some((sn) => sn.text.includes("Dear Principal"))).toBeTruthy();
  expect(report.snapshots.some((sn) => sn.text.includes("copied from somewhere"))).toBeFalsy();

  // 8. 휴대폰 화면 (같은 학생 토큰으로 다른 기기 크기)
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "ko-KR" });
  await phone.addInitScript((s) => localStorage.setItem("writetrail:student:v1", s), JSON.stringify(sess));
  const pp = await phone.newPage();
  await pp.goto("/write/s");
  await expect(pp.getByLabel("초안 (영어)")).toBeVisible();
  await noHorizontalScroll(pp);
  await pp.screenshot({ path: `${SHOTS}/04-stage2-phone.png` });
  await pp.getByRole("button", { name: /^AI 도우미/ }).click();
  await expect(pp.getByRole("button", { name: "AI 도우미 닫기" })).toBeVisible();
  await pp.screenshot({ path: `${SHOTS}/05-phone-ai-sheet.png` });
  await phone.close();

  // 9. 고쳐쓰기: 최종 글이 초안으로 시작, 문제 위치 찾기
  await page.getByRole("button", { name: "다음 단계로" }).click();
  const final = page.getByLabel("고쳐 쓴 글 (영어)");
  await expect(final).toHaveValue(/Dear Principal/);
  await page.getByRole("button", { name: "내 글에서 다시 볼 곳 찾기" }).click();
  await expect(page.getByRole("heading", { name: "받은 도움" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/06-stage3-locate.png`, fullPage: true });
  await final.click();
  await page.keyboard.press("End");
  await page.keyboard.type("Thank you for reading.");

  // 10. 점검·제출
  await page.getByRole("button", { name: "다음 단계로" }).click();
  await expect(page.getByRole("heading", { name: "체크리스트" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /AI 활용 내역/ })).toBeVisible();
  await expect(page.getByText("내가 물은 것: 불편한")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "제출하기" }).click();
  await expect(page.getByText("AI 도움을 받았다면 한 줄 성찰을 적어 주세요.")).toBeVisible();
  await page.getByLabel(/한 줄 성찰/).fill("단어 후보 중 uncomfortable 을 내가 골라 썼다");
  for (const cb of await page.getByRole("checkbox").all()) await cb.check();
  await page.screenshot({ path: `${SHOTS}/07-stage4.png`, fullPage: true });
  await page.getByRole("button", { name: "제출하기" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "제출하기" }).click();

  // 11. 제출 후 읽기 전용
  await expect(page.getByRole("heading", { name: "제출했어요" })).toBeVisible();
  await expect(page.getByText(/Thank you for reading\./)).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByTestId("my-process")).toContainText("초안 → 최종");
  await expect(page.getByTestId("my-feedback")).toContainText("피드백을 보내면 여기에 나타나요");

  // 12. 교사가 피드백 초안을 만들어 보내면, 새로 열었을 때 학생에게 보인다
  const studentId = (await (await request.get(`/api/write/tasks/${t.id}`, { headers: { "x-teacher-key": t.key } })).json()).students[0].id;
  const g = await request.post(`/api/write/tasks/${t.id}/students/${studentId}/feedback`, { headers: { "x-teacher-key": t.key }, data: {} });
  expect(g.ok(), await g.text()).toBeTruthy();
  const rel = await request.put(`/api/write/tasks/${t.id}/students/${studentId}/review`, {
    headers: { "x-teacher-key": t.key },
    data: { feedback: { items: [], strength: "과정이 잘 보이는 글이에요." }, feedbackRelease: true },
  });
  expect(rel.ok(), await rel.text()).toBeTruthy();
  await page.reload();
  await expect(page.getByRole("heading", { name: "제출했어요" })).toBeVisible();
  await expect(page.getByTestId("my-feedback")).toContainText("과정이 잘 보이는 글이에요.");
  await page.screenshot({ path: `${SHOTS}/08-submitted.png`, fullPage: true });
});

test("AI 없이(기본) 과제: 동의 화면 안내, 쓰는 동안 AI 도우미 버튼 없음", async ({ page, request }) => {
  const res = await request.post("/api/write/tasks", {
    data: {
      title: "AI 없이 쓰기 (E2E)",
      prompt: "Write an email to your principal about one change you want at school.",
      gradeLabel: "고1 영어",
      minWords: 30,
      maxWords: 120,
      timeLimitMin: 35,
      rubric: DEFAULT_RUBRIC,
      policy: NO_AI_POLICY,
    },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const j = (await res.json()) as { task: { id: string; joinCode: string }; teacherKey: string };
  await page.goto(`/write/join?code=${j.task.joinCode}`);
  await page.getByLabel("번호 또는 별명").fill("3번");
  await page.getByRole("button", { name: "참여하기" }).click();
  await expect(page.getByRole("heading", { name: "이번 평가는 AI 없이 써요" })).toBeVisible();
  await expect(page.getByText("AI 도우미에게 묻고 받은 내용")).toHaveCount(0);
  await page.getByRole("button", { name: "알겠어요, 시작할게요" }).click();
  await patchTask(request, { id: j.task.id, key: j.teacherKey }, { status: "open", currentStage: 2 });
  await expect(page.getByLabel("구상 메모")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: /^AI 도우미/ })).toHaveCount(0);
  await expect(page.getByLabel("구상 메모")).toHaveAttribute("autocorrect", "off");
});
