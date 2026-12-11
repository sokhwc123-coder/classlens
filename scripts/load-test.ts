/**
 * 부하 테스트: 학생 N명(기본 30)이 동시에 참여 → 응답 제출 → 폴링하고, 교사 화면이 2초마다 갱신되는 상황을 재현한다.
 * 실행: API_TEST_URL=http://localhost:3210 npx tsx scripts/load-test.ts [학생수] [폴링 초]
 * (서버는 RATE_LIMIT_DISABLED=true 로 띄워야 한다. 운영 서버에 실행하지 말 것)
 */
const BASE = process.env.API_TEST_URL ?? "http://localhost:3210";
const N = Number(process.argv[2] ?? 30);
const POLL_SECONDS = Number(process.argv[3] ?? 20);

type Timing = { name: string; ms: number; status: number };
const timings: Timing[] = [];

async function call(name: string, path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const t0 = performance.now();
  const res = await fetch(BASE + path, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => null);
  timings.push({ name, ms: performance.now() - t0, status: res.status });
  return { status: res.status, data };
}

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]! : 0;
};

async function main() {
  const created = await call("create", "/api/lessons", {
    method: "POST",
    body: { title: "부하 테스트", subject: "영어", gradeLabel: "고1", learningGoal: "현재완료", check: { prompt: "차이를 설명하세요", criteria: ["기준1"], expectedMisconceptions: [], askConfidence: false } },
  });
  const { lesson, teacherKey, checkId } = created.data;
  const T = { "x-teacher-key": teacherKey };
  await call("open", `/api/lessons/${lesson.id}/checks/${checkId}`, { method: "PATCH", headers: T, body: { status: "open" } });

  let stop = false;
  const teacherPoll = (async () => {
    while (!stop) {
      await call("teacher_state", `/api/lessons/${lesson.id}`, { headers: T });
      await new Promise((r) => setTimeout(r, 2000));
    }
  })();

  const t0 = performance.now();
  const students = Array.from({ length: N }, (_, i) => (async () => {
    const j = await call("join", "/api/join", { method: "POST", body: { code: lesson.joinCode, nickname: `학생${i + 1}` } });
    if (j.status >= 300) return { ok: false, why: `join ${j.status}` };
    const S = { "x-participant-token": j.data.token };
    await call("student_state", "/api/student/state", { headers: S });
    // 학생마다 0~3초 뒤 제출, 일부는 한 번 수정
    await new Promise((r) => setTimeout(r, Math.random() * 3000));
    const sub = await call("submit", "/api/student/responses", { method: "POST", headers: S, body: { checkId, text: `학생${i + 1}의 답: B는 지금까지 이어진다` } });
    if (sub.status >= 300) return { ok: false, why: `submit ${sub.status}` };
    if (i % 3 === 0) await call("resubmit", "/api/student/responses", { method: "POST", headers: S, body: { checkId, text: `학생${i + 1}의 수정한 답` } });
    const end = Date.now() + POLL_SECONDS * 1000;
    while (Date.now() < end) {
      await new Promise((r) => setTimeout(r, 3000));
      await call("student_state", "/api/student/state", { headers: S });
    }
    return { ok: true };
  })());
  const results = await Promise.all(students);
  stop = true;
  await teacherPoll;
  const wall = performance.now() - t0;

  const final = await call("teacher_state", `/api/lessons/${lesson.id}`, { headers: T });
  const resp = final.data.responses.filter((r: { checkId: string }) => r.checkId === checkId);
  const uniqueParticipants = new Set(resp.map((r: { participantId: string }) => r.participantId)).size;
  const edited = resp.filter((r: { text: string }) => r.text.includes("수정한 답")).length;

  // 정리
  await call("delete", `/api/lessons/${lesson.id}`, { method: "DELETE", headers: T });

  const byName = new Map<string, Timing[]>();
  for (const t of timings) byName.set(t.name, [...(byName.get(t.name) ?? []), t]);
  const rows = [...byName.entries()].map(([name, ts]) => ({
    요청: name,
    횟수: ts.length,
    실패: ts.filter((t) => t.status >= 400).length,
    p50_ms: Math.round(pct(ts.map((t) => t.ms), 50)),
    p95_ms: Math.round(pct(ts.map((t) => t.ms), 95)),
    max_ms: Math.round(Math.max(...ts.map((t) => t.ms))),
  }));
  console.table(rows);
  const report = {
    base: BASE,
    students: N,
    pollSeconds: POLL_SECONDS,
    wallSeconds: Math.round(wall / 100) / 10,
    studentFailures: results.filter((r) => !r.ok),
    responsesStored: resp.length,
    uniqueParticipants,
    expectedEdited: Math.ceil(N / 3),
    edited,
    totalRequests: timings.length,
    failedRequests: timings.filter((t) => t.status >= 400).length,
  };
  console.log(JSON.stringify(report, null, 2));
  const pass = report.studentFailures.length === 0 && resp.length === N && uniqueParticipants === N && edited === report.expectedEdited && report.failedRequests === 0;
  console.log(pass ? "PASS: 손실·중복 없음" : "FAIL");
  process.exit(pass ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
