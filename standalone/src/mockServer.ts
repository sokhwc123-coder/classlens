/**
 * 브라우저 안에서 동작하는 가상 서버.
 * 실제 웹서비스의 /api/* 와 같은 주소·요청·응답 형식을 흉내 내어, 실제 화면 코드(src/components, src/app)를 수정 없이 그대로 쓴다.
 * - 데이터는 이 브라우저의 localStorage 에만 저장된다 (서버·DB 없음).
 * - 데모 수업의 분석: 실제 서비스와 같은 '사전 작성된 예시 분석' (src/lib/demo/data.ts)
 * - 직접 만든 수업의 분석: 실제 AI 대신 테스트용 키워드 규칙 분석기(src/lib/ai/mock.ts)를 실제 가드·파이프라인과 함께 실행
 */
import { assignGroups, promptFor, type Personalization } from "@/lib/personalize";
import { z } from "zod";
import { runPipeline } from "@/lib/ai/analyze";
import { MockProvider } from "@/lib/ai/mock";
import { PROMPT_VERSION } from "@/lib/ai/prompt";
import type { DemoItem, DemoScenario } from "@/lib/demo/data";
import { DEFAULT_SCENARIO_ID, findScenario, scenarioForPrompt, scenarioTemplate } from "@/lib/demo/scenarios";
import type {
  AnalysisRunDTO,
  AnalysisSummary,
  Category,
  CheckDTO,
  ClassificationDTO,
  Confidence,
  LessonDTO,
  ParticipantDTO,
  RecommendationDTO,
  ResponseDTO,
  StudentState,
  TeacherLessonState,
} from "@/lib/types";
import {
  createLessonInput,
  createReassessmentInput,
  joinInput,
  overrideInput,
  recommendationStatusInput,
  submitResponseInput,
  updateCheckInput,
  updateLessonInput,
} from "@/lib/validation";

// ---------------- 저장소 ----------------
interface LessonRow extends LessonDTO {
  teacherKey: string;
  lastActivityAt: string;
}
interface ParticipantRow extends ParticipantDTO {
  lessonId: string;
  token: string;
}
interface ResponseRow extends ResponseDTO {
  lessonId: string;
}
interface RunRow extends Omit<AnalysisRunDTO, "classifications"> {
  lessonId: string;
}
interface ClsRow extends ClassificationDTO {
  runId: string;
  responseUpdatedAt: string;
}
interface Db {
  lessons: LessonRow[];
  checks: (CheckDTO & { lessonId: string })[];
  participants: ParticipantRow[];
  responses: ResponseRow[];
  runs: RunRow[];
  classifications: ClsRow[];
}

export const DB_KEY = "classlens-demo:db:v1";
const empty = (): Db => ({ lessons: [], checks: [], participants: [], responses: [], runs: [], classifications: [] });

function load(): Db {
  try {
    const raw = localStorage.getItem(DB_KEY);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Db) } : empty();
  } catch {
    return empty();
  }
}
let db: Db = load();
const listeners = new Set<() => void>();
function save() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    /* 저장 공간이 없어도 메모리로 계속 동작 */
  }
  listeners.forEach((l) => l());
}
export function onDbChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function peekLessons(): LessonDTO[] {
  return db.lessons;
}
export function resetDb() {
  db = empty();
  save();
}

// ---------------- 도구 ----------------
class HttpError extends Error {
  constructor(public status: number, public userMessage: string, public code = "error") {
    super(userMessage);
  }
}
const now = () => new Date().toISOString();
function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    try {
      return crypto.randomUUID();
    } catch {
      /* 아래 대체 */
    }
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
const secret = () => uuid().replace(/-/g, "") + uuid().replace(/-/g, "");
const nicknameKey = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const strip = <T extends object, K extends keyof T>(o: T, ...keys: K[]): Omit<T, K> => {
  const c = { ...o };
  for (const k of keys) delete c[k];
  return c;
};
const toLesson = (l: LessonRow): LessonDTO => strip(l, "teacherKey", "lastActivityAt");
const toCheck = (c: Db["checks"][number]): CheckDTO => strip(c, "lessonId");
const toParticipant = (p: ParticipantRow): ParticipantDTO => strip(p, "lessonId", "token");
const toResponse = (r: ResponseRow): ResponseDTO => strip(r, "lessonId");
const touch = (lessonId: string) => {
  const l = db.lessons.find((x) => x.id === lessonId);
  if (l) l.lastActivityAt = now();
};

function newJoinCode(): string {
  for (;;) {
    const c = String(Math.floor(100000 + Math.random() * 900000));
    if (!db.lessons.some((l) => l.joinCode === c)) return c;
  }
}

// ---------------- 인증 ----------------
function requireTeacher(lessonId: string, key: string | null): LessonRow {
  const l = db.lessons.find((x) => x.id === lessonId);
  if (!l || !key || l.teacherKey !== key) throw new HttpError(403, "이 수업을 관리할 권한이 없습니다. 수업을 만든 기기에서 열거나 관리 링크를 사용해 주세요.", "forbidden");
  return l;
}
function requireParticipant(token: string | null): ParticipantRow {
  const p = token ? db.participants.find((x) => x.token === token) : undefined;
  if (!p) throw new HttpError(401, "참여 정보가 만료되었습니다. 참여 코드를 다시 입력해 주세요.", "bad_token");
  return p;
}
function getCheck(lessonId: string, checkId: string) {
  const c = db.checks.find((x) => x.id === checkId && x.lessonId === lessonId);
  if (!c) throw new HttpError(404, "질문을 찾을 수 없습니다.", "not_found");
  return c;
}

// ---------------- 수업·질문 ----------------
interface NewCheck {
  prompt: string;
  criteria: string[];
  expectedMisconceptions: string[];
  askConfidence: boolean;
}
function createLesson(input: { title: string; subject: string; gradeLabel: string; learningGoal: string; check: NewCheck; isDemo?: boolean }) {
  const teacherKey = secret();
  const lesson: LessonRow = {
    id: uuid(),
    joinCode: newJoinCode(),
    title: input.title,
    subject: input.subject,
    gradeLabel: input.gradeLabel,
    learningGoal: input.learningGoal,
    isDemo: Boolean(input.isDemo),
    joinOpen: true,
    createdAt: now(),
    teacherKey,
    lastActivityAt: now(),
  };
  db.lessons.push(lesson);
  const checkId = uuid();
  db.checks.push({
    id: checkId,
    lessonId: lesson.id,
    position: 1,
    kind: "diagnostic",
    prompt: input.check.prompt,
    criteria: input.check.criteria.map((text, i) => ({ id: `c${i + 1}`, text })),
    personalization: null,
    expectedMisconceptions: input.check.expectedMisconceptions,
    askConfidence: input.check.askConfidence,
    status: "draft",
    linkedCheckId: null,
    createdAt: now(),
    openedAt: null,
    closedAt: null,
  });
  save();
  return { lesson: toLesson(lesson), teacherKey, checkId };
}

function closeOpen(lessonId: string, exceptId?: string) {
  for (const c of db.checks) if (c.lessonId === lessonId && c.status === "open" && c.id !== exceptId) {
    c.status = "closed";
    c.closedAt = now();
  }
}

function setCheckStatus(lessonId: string, checkId: string, status: "draft" | "open" | "closed") {
  const c = getCheck(lessonId, checkId);
  if (status === "open") {
    closeOpen(lessonId, checkId);
    c.status = "open";
    c.openedAt = c.openedAt ?? now();
    c.closedAt = null;
  } else if (status === "closed") {
    c.status = "closed";
    c.closedAt = now();
  } else c.status = "draft";
  touch(lessonId);
  save();
}

// ---------------- 분석 결과 ----------------
function hydrateRun(r: RunRow): AnalysisRunDTO {
  return { ...strip(r, "lessonId"), classifications: r.status === "done" ? db.classifications.filter((c) => c.runId === r.id).map((c) => strip(c, "runId", "responseUpdatedAt")) : [] };
}
function latestRuns(lessonId: string): AnalysisRunDTO[] {
  const byCheck = new Map<string, RunRow>();
  for (const r of db.runs.filter((x) => x.lessonId === lessonId)) {
    const prev = byCheck.get(r.checkId);
    if (!prev || prev.startedAt <= r.startedAt) byCheck.set(r.checkId, r);
  }
  return [...byCheck.values()].map(hydrateRun);
}
function startRun(lessonId: string, checkId: string, source: AnalysisRunDTO["source"], model: string, responseCount: number): RunRow {
  const run: RunRow = {
    id: uuid(),
    lessonId,
    checkId,
    source,
    model,
    promptVersion: source === "precomputed" ? "demo" : PROMPT_VERSION,
    status: "running",
    error: null,
    summary: null,
    startedAt: now(),
    finishedAt: null,
    durationMs: null,
    responseCount,
  };
  db.runs.push(run);
  return run;
}
interface ClsInsert {
  responseId: string;
  responseUpdatedAt: string;
  aiCategory: Category;
  aiConfidence: "high" | "medium" | "low";
  criteria: ClassificationDTO["criteria"];
  evidence: string[];
  rationale: string;
  flags: string[];
  patternKeys: string[];
}
function finishRun(run: RunRow, summary: AnalysisSummary, items: ClsInsert[]) {
  // 실제 서비스와 같이: 학생이 답을 고치지 않았다면 이전 분석의 교사 수정을 이어받는다
  const prior = db.classifications
    .filter((c) => c.teacherCategory && db.runs.some((r) => r.id === c.runId && r.checkId === run.checkId && r.id !== run.id))
    .sort((a, b) => (b.reviewedAt ?? "").localeCompare(a.reviewedAt ?? ""));
  for (const it of items) {
    const p = prior.find((c) => c.responseId === it.responseId);
    const keep = p && p.responseUpdatedAt === it.responseUpdatedAt;
    db.classifications.push({
      id: uuid(),
      runId: run.id,
      ...it,
      teacherCategory: keep ? p.teacherCategory : null,
      teacherNote: keep ? p.teacherNote : null,
      reviewedAt: keep ? p.reviewedAt : null,
    });
  }
  run.status = "done";
  run.summary = summary;
  run.finishedAt = now();
  run.durationMs = Date.now() - new Date(run.startedAt).getTime();
  save();
}

// ---------------- 데모: 가상 응답 ----------------
function roundFor(c: CheckDTO): { scenario: DemoScenario; items: DemoItem[]; isRound2: boolean } {
  const isRound2 = Boolean(c.linkedCheckId);
  const base = isRound2 ? (db.checks.find((x) => x.id === c.linkedCheckId) ?? c) : c;
  const scenario = scenarioForPrompt(base.prompt);
  return { scenario, items: isRound2 ? scenario.round2 : scenario.round1, isRound2 };
}

function simulate(lesson: LessonRow, check: CheckDTO, n: number) {
  if (!lesson.isDemo) throw new HttpError(403, "가상 응답은 데모 수업에서만 사용할 수 있습니다.", "not_demo");
  if (check.status !== "open") throw new HttpError(409, "질문이 열려 있을 때만 응답을 받을 수 있습니다.", "check_closed");
  const { items } = roundFor(check);
  const done = new Set(
    db.responses
      .filter((r) => r.checkId === check.id)
      .map((r) => db.participants.find((p) => p.id === r.participantId))
      .filter((p) => p?.isSimulated)
      .map((p) => p!.nickname.replace(/\(가상\)$/, "")),
  );
  const todo = items.filter((i) => !done.has(i.nickname)).slice(0, Math.max(1, Math.min(n, 30)));
  for (const item of todo) {
    let p = db.participants.find((x) => x.lessonId === lesson.id && x.isSimulated && x.nickname.replace(/\(가상\)$/, "") === item.nickname);
    if (!p) {
      // 직접 참여한 사람이 같은 이름을 쓰면 가상 학생 이름에 표시를 붙인다
      const taken = db.participants.some((x) => x.lessonId === lesson.id && nicknameKey(x.nickname) === nicknameKey(item.nickname));
      p = { id: uuid(), lessonId: lesson.id, nickname: taken ? `${item.nickname}(가상)` : item.nickname, createdAt: now(), isSimulated: true, token: secret() };
      db.participants.push(p);
    }
    upsertResponse(p.id, lesson.id, check.id, item.text, item.confidence, false);
  }
  save();
  return { added: todo.length, remaining: items.length - done.size - todo.length };
}

function applyPrecomputed(lesson: LessonRow, check: CheckDTO): string {
  if (!lesson.isDemo) throw new HttpError(403, "사전 분석은 데모 수업에서만 사용할 수 있습니다.", "not_demo");
  const rows = db.responses
    .filter((r) => r.checkId === check.id)
    .map((r) => {
      const p = db.participants.find((x) => x.id === r.participantId)!;
      return { ...r, nickname: p.nickname.replace(/\(가상\)$/, ""), isSimulated: p.isSimulated };
    });
  if (rows.length === 0) throw new HttpError(400, "분석할 답변이 아직 없습니다.", "no_responses");
  const { scenario, items, isRound2 } = roundFor(check);
  const base = isRound2 ? scenario.round2Summary : scenario.round1Summary;
  const byNick = new Map(items.map((i) => [i.nickname, i]));
  const keysByResponse = new Map<string, string[]>();
  const classifications: ClsInsert[] = rows.map((r) => {
    const item = r.isSimulated ? byNick.get(r.nickname) : undefined;
    if (item && item.text === r.text) {
      keysByResponse.set(r.id, item.patterns);
      return {
        responseId: r.id,
        responseUpdatedAt: r.updatedAt,
        aiCategory: item.category,
        aiConfidence: item.aiConfidence,
        criteria: item.ratings.map((rating, idx) => ({ criterionId: `c${idx + 1}`, rating, evidence: rating === "not_evident" ? "" : (item.quotes[0] ?? "") })),
        evidence: item.quotes,
        rationale: item.rationale,
        flags: item.flags,
        patternKeys: item.patterns,
      };
    }
    return {
      responseId: r.id,
      responseUpdatedAt: r.updatedAt,
      aiCategory: "insufficient",
      aiConfidence: "low",
      criteria: check.criteria.map((_, i) => i + 1).map((n) => ({ criterionId: `c${n}`, rating: "not_evident" as const, evidence: "" })),
      evidence: [],
      rationale: "직접 참여해 작성한 답변은 사전 작성된 예시 분석에 포함되어 있지 않습니다. 실제 AI 분석이 연결된 환경에서 분석할 수 있습니다. 교사 판단으로 분류를 지정해 보세요.",
      flags: ["not_in_precomputed"],
      patternKeys: [],
    };
  });
  const patterns = base.patterns
    .map((p) => ({
      key: p.key,
      kind: p.kind,
      label: p.label,
      description: p.description,
      responseIds: rows.filter((r) => keysByResponse.get(r.id)?.includes(p.key)).map((r) => r.id),
      priorKey: "priorKey" in p ? (p.priorKey as string | null) : null,
    }))
    .filter((p) => p.responseIds.length >= 2);
  const kept = new Set(patterns.map((p) => p.key));
  const recommendations: RecommendationDTO[] = base.recommendations
    .map((r) => ({ ...r, steps: [...r.steps], examples: [...r.examples], ccqs: [...r.ccqs], targetPatternKeys: r.targetPatternKeys.filter((k) => kept.has(k)), status: "suggested" as const }))
    .filter((r) => r.targetPatternKeys.length > 0);
  const matched = keysByResponse.size;
  const extras = rows.length - matched;
  let classSummary = base.classSummary;
  if (matched !== items.length) {
    const n = (c: string) => classifications.filter((x) => x.aiCategory === c).length;
    classSummary = `지금까지 받은 답변 ${rows.length}개 기준입니다. 개념 이해 ${n("understood")}명, 부분 이해 ${n("partial")}명, 오개념 의심 ${n("misconception")}명, 판단 보류 ${n("insufficient")}명입니다. (가상 응답 ${items.length}개 중 ${matched}개만 받은 상태라 사전 작성된 전체 요약 대신 개수만 표시합니다.)`;
  } else if (extras > 0) {
    classSummary += ` 직접 참여해 작성한 답변 ${extras}개는 사전 분석 대상이 아니어서 '판단 보류'로 표시됩니다.`;
  }
  const run = startRun(lesson.id, check.id, "precomputed", "precomputed-demo-v1", rows.length);
  finishRun(
    run,
    {
      classSummary,
      patterns,
      recommendations,
      reassessmentDraft: isRound2 ? null : { prompt: scenarioTemplate(scenario).reassessment.prompt, note: scenario.reassessNote },
    },
    classifications,
  );
  return run.id;
}

// ---------------- 직접 만든 수업: 규칙 기반 시뮬레이션 분석 ----------------
function startSimulatedAnalysis(lesson: LessonRow, check: CheckDTO): string {
  const responses = db.responses.filter((r) => r.checkId === check.id);
  if (responses.length === 0) throw new HttpError(400, "분석할 답변이 아직 없습니다.", "no_responses");
  if (db.runs.some((r) => r.checkId === check.id && r.status === "running")) throw new HttpError(409, "이미 분석이 진행 중입니다. 잠시만 기다려 주세요.", "already_running");
  let priorPatterns: { key: string; kind: "misconception" | "gap"; label: string; description: string }[] | undefined;
  if (check.linkedCheckId) {
    const prior = latestRuns(lesson.id).find((r) => r.checkId === check.linkedCheckId && r.status === "done");
    priorPatterns = prior?.summary?.patterns.map((p) => ({ key: p.key, kind: p.kind, label: p.label, description: p.description }));
  }
  const run = startRun(lesson.id, check.id, "mock", "rule-based-mock (브라우저 시뮬레이션)", responses.length);
  save();
  const keyed = responses.map((r, i) => ({ key: `r${i + 1}`, r }));
  // 분석 대기 화면을 보여 주기 위해 잠시 기다린 뒤 실행한다 (실제 AI는 보통 수십 초)
  setTimeout(async () => {
    try {
      const result = await runPipeline(
        new MockProvider(),
        {
          subject: lesson.subject,
          gradeLabel: lesson.gradeLabel,
          learningGoal: lesson.learningGoal,
          prompt: check.prompt,
          criteria: check.criteria,
          expectedMisconceptions: check.expectedMisconceptions,
          priorPatterns,
        },
        keyed.map((k) => ({ id: k.key, text: k.r.text })),
      );
      const idByKey = new Map(keyed.map((k) => [k.key, k.r.id]));
      finishRun(
        run,
        {
          classSummary: result.synthesis.classSummary,
          patterns: result.synthesis.patterns.map((p) => ({
            key: p.key,
            kind: p.kind,
            label: p.label,
            description: p.description,
            responseIds: p.responseKeys.map((k) => idByKey.get(k)!).filter(Boolean),
            priorKey: p.priorKey,
          })),
          recommendations: result.synthesis.recommendations.map((r, i): RecommendationDTO => ({ id: `rec${i + 1}`, ...r, status: "suggested" })),
          reassessmentDraft: result.synthesis.reassessmentDraft,
        },
        result.classifications.map((c) => {
          const resp = keyed.find((k) => k.key === c.responseKey)!.r;
          return {
            responseId: resp.id,
            responseUpdatedAt: resp.updatedAt,
            aiCategory: c.category,
            aiConfidence: c.confidence,
            criteria: c.criteria,
            evidence: c.evidence,
            rationale: c.rationale + (c.guardNotes.length ? ` [검증: ${c.guardNotes.join(" ")}]` : ""),
            flags: c.flags,
            patternKeys: c.patternKeys,
          };
        }),
      );
    } catch {
      run.status = "error";
      run.error = "시뮬레이션 분석 중 오류가 발생했습니다. 다시 시도해 주세요.";
      run.finishedAt = now();
      save();
    }
  }, 2200);
  return run.id;
}

// ---------------- 학생 ----------------
function joinLesson(code: string, nickname: string) {
  const lesson = db.lessons.find((l) => l.joinCode === code);
  if (!lesson) throw new HttpError(404, "참여 코드를 찾을 수 없습니다. 선생님 화면의 6자리 숫자를 다시 확인해 주세요.", "bad_code");
  if (!lesson.joinOpen) throw new HttpError(403, "선생님이 수업 참여를 마감했습니다.", "join_closed");
  if (db.participants.filter((p) => p.lessonId === lesson.id).length >= 80) throw new HttpError(403, "이 수업의 참여 인원(최대 80명)이 가득 찼습니다.", "full");
  if (db.participants.some((p) => p.lessonId === lesson.id && nicknameKey(p.nickname) === nicknameKey(nickname))) {
    throw new HttpError(409, "같은 이름(별명)이 이미 참여 중입니다. 번호를 붙이는 등 다른 이름을 입력해 주세요.", "nickname_taken");
  }
  const p: ParticipantRow = { id: uuid(), lessonId: lesson.id, nickname, createdAt: now(), isSimulated: false, token: secret() };
  db.participants.push(p);
  touch(lesson.id);
  save();
  return { participantId: p.id, token: p.token, lessonId: lesson.id };
}

function studentState(p: ParticipantRow): StudentState {
  const lesson = db.lessons.find((l) => l.id === p.lessonId);
  if (!lesson) throw new HttpError(404, "수업이 삭제되었습니다.", "lesson_gone");
  const visible = db.checks
    .filter((c) => c.lessonId === p.lessonId && (c.status === "open" || c.status === "closed"))
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || b.position - a.position);
  const c = visible[0];
  const r = c ? db.responses.find((x) => x.checkId === c.id && x.participantId === p.id) : undefined;
  return {
    lessonTitle: lesson.title,
    nickname: p.nickname,
    joinOpen: lesson.joinOpen,
    activeCheck: c ? { id: c.id, prompt: promptFor(c.prompt, c.personalization, p.id), askConfidence: c.askConfidence, kind: c.kind, status: c.status } : null,
    myResponse: r ? { text: r.text, confidence: r.confidence, updatedAt: r.updatedAt } : null,
    answeredCount: db.responses.filter((x) => x.participantId === p.id).length,
  };
}

function upsertResponse(participantId: string, lessonId: string, checkId: string, text: string, confidence: Confidence | null, persist = true): ResponseDTO {
  const c = getCheck(lessonId, checkId);
  if (c.status !== "open") throw new HttpError(409, "이 질문은 답변이 마감되었습니다.", "check_closed");
  let r = db.responses.find((x) => x.checkId === checkId && x.participantId === participantId);
  if (r) {
    r.text = text;
    r.confidence = confidence;
    r.updatedAt = now();
  } else {
    r = { id: uuid(), lessonId, checkId, participantId, text, confidence, createdAt: now(), updatedAt: now() };
    db.responses.push(r);
  }
  touch(lessonId);
  if (persist) save();
  return toResponse(r);
}

// ---------------- 라우팅 ----------------
type Handler = (m: RegExpMatchArray, body: unknown, h: { teacher: string | null; student: string | null }) => [number, unknown];
const routes: [string, RegExp, Handler][] = [
  ["GET", /^\/api\/health$/, () => [200, { ok: true, db: "browser-localStorage", ai: false }]],
  ["GET", /^\/api\/lessons$/, () => [200, { requiresAccessCode: false, aiAvailable: true }]],
  [
    "POST",
    /^\/api\/lessons$/,
    (_m, body) => {
      const input = createLessonInput.parse(body);
      return [201, { ...createLesson({ title: input.title, subject: input.subject, gradeLabel: input.gradeLabel, learningGoal: input.learningGoal, check: input.check }), aiAvailable: true }];
    },
  ],
  [
    "POST",
    /^\/api\/demo$/,
    (_m, body) => {
      const id = (body as { scenario?: unknown } | null)?.scenario;
      const scenario = findScenario(typeof id === "string" ? id : DEFAULT_SCENARIO_ID);
      if (!scenario) throw new HttpError(400, "없는 데모 수업입니다.", "bad_scenario");
      const t = scenarioTemplate(scenario);
      return [
        201,
        createLesson({
          title: scenario.title,
          subject: "영어",
          gradeLabel: scenario.gradeLabel,
          learningGoal: t.learningGoal,
          check: { prompt: t.prompt, criteria: t.criteria, expectedMisconceptions: t.expectedMisconceptions, askConfidence: true },
          isDemo: true,
        }),
      ];
    },
  ],
  [
    "GET",
    /^\/api\/lessons\/([^/]+)$/,
    (m, _b, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const state: TeacherLessonState = {
        lesson: toLesson(l),
        checks: db.checks.filter((c) => c.lessonId === l.id).sort((a, b) => a.position - b.position).map(toCheck),
        participants: db.participants.filter((p) => p.lessonId === l.id).map(toParticipant),
        responses: db.responses.filter((r) => r.lessonId === l.id).map(toResponse),
        analyses: latestRuns(l.id),
        aiAvailable: true,
        serverTime: now(),
      };
      return [200, state];
    },
  ],
  [
    "PATCH",
    /^\/api\/lessons\/([^/]+)$/,
    (m, body, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const input = updateLessonInput.parse(body);
      if (input.joinOpen !== undefined) l.joinOpen = input.joinOpen;
      if (input.title !== undefined) l.title = input.title;
      touch(l.id);
      save();
      return [200, { ok: true }];
    },
  ],
  [
    "DELETE",
    /^\/api\/lessons\/([^/]+)$/,
    (m, _b, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const runIds = new Set(db.runs.filter((r) => r.lessonId === l.id).map((r) => r.id));
      db = {
        lessons: db.lessons.filter((x) => x.id !== l.id),
        checks: db.checks.filter((x) => x.lessonId !== l.id),
        participants: db.participants.filter((x) => x.lessonId !== l.id),
        responses: db.responses.filter((x) => x.lessonId !== l.id),
        runs: db.runs.filter((x) => x.lessonId !== l.id),
        classifications: db.classifications.filter((x) => !runIds.has(x.runId)),
      };
      save();
      return [200, { ok: true }];
    },
  ],
  [
    "POST",
    /^\/api\/lessons\/([^/]+)\/checks$/,
    (m, body, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const input = createReassessmentInput.parse(body);
      if (input.linkedCheckId && !db.checks.some((c) => c.id === input.linkedCheckId && c.lessonId === l.id)) throw new HttpError(400, "연결할 진단 질문을 찾을 수 없습니다.", "bad_link");
      const max = Math.max(0, ...db.checks.filter((c) => c.lessonId === l.id).map((c) => c.position));
      if (max >= 10) throw new HttpError(400, "한 수업에는 질문을 최대 10개까지 만들 수 있습니다.", "too_many_checks");
      if (input.openNow) closeOpen(l.id);
      // 학생별 재평가: 지금 시점의 1차 판단(교사 수정 우선)으로 그룹을 정해 저장 (서버와 같은 규칙)
      let personalization: Personalization | null = null;
      if (input.personalization && input.linkedCheckId) {
        const run = db.runs
          .filter((r) => r.checkId === input.linkedCheckId && r.status === "done")
          .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
        const rows = run
          ? db.classifications
              .filter((c) => c.runId === run.id)
              .map((c) => ({ participantId: db.responses.find((r) => r.id === c.responseId)?.participantId ?? "", category: c.teacherCategory ?? c.aiCategory }))
              .filter((r) => r.participantId)
          : [];
        personalization = { ...input.personalization, assignments: assignGroups(rows) };
      }
      const check = {
        id: uuid(),
        lessonId: l.id,
        position: max + 1,
        kind: (input.linkedCheckId ? "reassessment" : "diagnostic") as CheckDTO["kind"],
        prompt: input.prompt,
        criteria: input.criteria.map((text, i) => ({ id: `c${i + 1}`, text })),
        expectedMisconceptions: input.expectedMisconceptions,
        askConfidence: input.askConfidence,
        status: (input.openNow ? "open" : "draft") as CheckDTO["status"],
        linkedCheckId: input.linkedCheckId ?? null,
        personalization,
        createdAt: now(),
        openedAt: input.openNow ? now() : null,
        closedAt: null,
      };
      db.checks.push(check);
      touch(l.id);
      save();
      return [201, { check: toCheck(check) }];
    },
  ],
  [
    "PATCH",
    /^\/api\/lessons\/([^/]+)\/checks\/([^/]+)$/,
    (m, body, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      getCheck(l.id, m[2]!);
      const input = updateCheckInput.parse(body);
      if (input.status) setCheckStatus(l.id, m[2]!, input.status);
      return [200, { check: toCheck(getCheck(l.id, m[2]!)) }];
    },
  ],
  [
    "POST",
    /^\/api\/lessons\/([^/]+)\/checks\/([^/]+)\/analyze$/,
    (m, body, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const c = getCheck(l.id, m[2]!);
      const { mode } = z.object({ mode: z.enum(["ai", "precomputed"]).default("ai") }).parse(body ?? {});
      if (mode === "precomputed") return [201, { runId: applyPrecomputed(l, c), status: "done" }];
      return [202, { runId: startSimulatedAnalysis(l, c), status: "running" }];
    },
  ],
  [
    "POST",
    /^\/api\/lessons\/([^/]+)\/checks\/([^/]+)\/simulate$/,
    (m, body, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const c = getCheck(l.id, m[2]!);
      const { count } = z.object({ count: z.number().int().min(1).max(30).default(3) }).parse(body ?? {});
      return [200, simulate(l, c, count)];
    },
  ],
  [
    "PATCH",
    /^\/api\/lessons\/([^/]+)\/classifications\/([^/]+)$/,
    (m, body, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const input = overrideInput.parse(body);
      const c = db.classifications.find((x) => x.id === m[2] && db.runs.some((r) => r.id === x.runId && r.lessonId === l.id));
      if (!c) throw new HttpError(404, "분류 결과를 찾을 수 없습니다.", "not_found");
      c.teacherCategory = input.teacherCategory;
      if (input.teacherNote !== undefined && input.teacherNote !== null) c.teacherNote = input.teacherNote;
      c.reviewedAt = now();
      save();
      return [200, { classification: strip(c, "runId", "responseUpdatedAt") }];
    },
  ],
  [
    "PATCH",
    /^\/api\/lessons\/([^/]+)\/runs\/([^/]+)\/recommendations\/([^/]+)$/,
    (m, body, h) => {
      const l = requireTeacher(m[1]!, h.teacher);
      const { status } = recommendationStatusInput.parse(body);
      const run = db.runs.find((r) => r.id === m[2] && r.lessonId === l.id);
      if (!run) throw new HttpError(404, "분석 결과를 찾을 수 없습니다.", "not_found");
      if (!run.summary) throw new HttpError(409, "분석이 아직 끝나지 않았습니다.", "not_ready");
      const rec = run.summary.recommendations.find((r) => r.id === m[3]);
      if (!rec) throw new HttpError(404, "추천 활동을 찾을 수 없습니다.", "not_found");
      rec.status = status;
      save();
      return [200, { summary: run.summary }];
    },
  ],
  [
    "POST",
    /^\/api\/join$/,
    (_m, body) => {
      const { code, nickname } = joinInput.parse(body);
      return [201, joinLesson(code, nickname)];
    },
  ],
  ["GET", /^\/api\/student\/state$/, (_m, _b, h) => [200, studentState(requireParticipant(h.student))]],
  [
    "POST",
    /^\/api\/student\/responses$/,
    (_m, body, h) => {
      const p = requireParticipant(h.student);
      const input = submitResponseInput.parse(body);
      const r = upsertResponse(p.id, p.lessonId, input.checkId, input.text, input.confidence ?? null);
      return [201, { ok: true, updatedAt: r.updatedAt }];
    },
  ],
];

function handle(method: string, url: string, body: unknown, headers: Headers): [number, unknown] {
  const path = url.split("?")[0]!;
  for (const [m, re, fn] of routes) {
    if (m !== method) continue;
    const match = path.match(re);
    if (!match) continue;
    try {
      return fn(match, body, { teacher: headers.get("x-teacher-key"), student: headers.get("x-participant-token") });
    } catch (e) {
      if (e instanceof HttpError) return [e.status, { error: e.userMessage, code: e.code }];
      if (e instanceof z.ZodError) return [400, { error: e.issues[0]?.message ?? "입력값을 확인해 주세요.", code: "invalid_input" }];
      console.error("[classlens-demo]", e);
      return [500, { error: "일시적인 오류가 발생했습니다.", code: "server_error" }];
    }
  }
  return [404, { error: "요청한 기능을 찾을 수 없습니다.", code: "not_found" }];
}

/** window.fetch 를 감싸 /api/* 요청을 가상 서버로 보낸다. */
export function installMockServer() {
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
    if (!url.startsWith("/api/")) return original(input, init);
    const method = (init?.method ?? "GET").toUpperCase();
    let body: unknown = undefined;
    if (typeof init?.body === "string") {
      try {
        body = JSON.parse(init.body);
      } catch {
        return new Response(JSON.stringify({ error: "요청 형식이 올바르지 않습니다.", code: "bad_json" }), { status: 400 });
      }
    }
    // 실제 네트워크처럼 아주 짧은 지연을 둔다
    await new Promise((r) => setTimeout(r, 60 + Math.random() * 90));
    const [status, data] = handle(method, url, body, new Headers(init?.headers));
    return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  };
}
