import "server-only";
import { assignGroups, promptFor, type Personalization } from "./personalize";
import { getDb } from "./db";
import { HttpError } from "./http";
import { hashSecret, isUuid, newId, newJoinCode, newSecret, nicknameKey, secretMatches } from "./security";
import type {
  AnalysisRunDTO,
  AnalysisSummary,
  Category,
  CheckDTO,
  ClassificationDTO,
  Confidence,
  Criterion,
  LessonDTO,
  ParticipantDTO,
  ResponseDTO,
  StudentState,
} from "./types";

// ---------- 행(row) → DTO 변환 ----------
type Row = Record<string, unknown>;
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const parseJson = <T,>(v: unknown, fallback: T): T => {
  if (v === null || v === undefined) return fallback;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  return v as T;
};

function toLesson(r: Row): LessonDTO {
  return {
    id: r.id as string,
    joinCode: r.join_code as string,
    title: r.title as string,
    subject: r.subject as string,
    gradeLabel: r.grade_label as string,
    learningGoal: r.learning_goal as string,
    isDemo: Boolean(r.is_demo),
    joinOpen: Boolean(r.join_open),
    createdAt: iso(r.created_at)!,
  };
}

function toCheck(r: Row): CheckDTO {
  return {
    id: r.id as string,
    position: Number(r.position),
    kind: r.kind as CheckDTO["kind"],
    prompt: r.prompt as string,
    criteria: parseJson<Criterion[]>(r.criteria, []),
    expectedMisconceptions: parseJson<string[]>(r.expected_misconceptions, []),
    askConfidence: Boolean(r.ask_confidence),
    status: r.status as CheckDTO["status"],
    linkedCheckId: (r.linked_check_id as string) ?? null,
    personalization: parseJson<Personalization | null>(r.personalization, null),
    createdAt: iso(r.created_at)!,
    openedAt: iso(r.opened_at),
    closedAt: iso(r.closed_at),
  };
}

function toParticipant(r: Row): ParticipantDTO {
  return {
    id: r.id as string,
    nickname: r.nickname as string,
    createdAt: iso(r.created_at)!,
    isSimulated: Boolean(r.is_simulated),
  };
}

function toResponse(r: Row): ResponseDTO {
  return {
    id: r.id as string,
    checkId: r.check_id as string,
    participantId: r.participant_id as string,
    text: r.text as string,
    confidence: (r.confidence === null || r.confidence === undefined ? null : Number(r.confidence)) as Confidence | null,
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
  };
}

function toClassification(r: Row): ClassificationDTO {
  return {
    id: r.id as string,
    responseId: r.response_id as string,
    aiCategory: r.ai_category as Category,
    aiConfidence: r.ai_confidence as ClassificationDTO["aiConfidence"],
    criteria: parseJson(r.criteria, []),
    evidence: parseJson(r.evidence, []),
    rationale: r.rationale as string,
    flags: parseJson(r.flags, []),
    patternKeys: parseJson(r.pattern_keys, []),
    teacherCategory: (r.teacher_category as Category) ?? null,
    teacherNote: (r.teacher_note as string) ?? null,
    reviewedAt: iso(r.reviewed_at),
  };
}

// ---------- 교사 인증 ----------

/** 교사 관리 키를 검증하고 수업을 반환한다. 존재 여부를 노출하지 않도록 404/403을 구분하지 않는다. */
export async function requireTeacher(lessonId: string, teacherKey: string | null): Promise<LessonDTO> {
  if (!isUuid(lessonId) || !teacherKey) throw new HttpError(403, "이 수업을 관리할 권한이 없습니다. 관리 링크로 다시 접속해 주세요.", "forbidden");
  const db = await getDb();
  const rows = await db.query("SELECT * FROM lessons WHERE id = $1", [lessonId]);
  const row = rows[0];
  if (!row || !secretMatches(teacherKey, row.teacher_key_hash as string)) {
    throw new HttpError(403, "이 수업을 관리할 권한이 없습니다. 관리 링크로 다시 접속해 주세요.", "forbidden");
  }
  return toLesson(row);
}

export async function requireParticipant(token: string | null): Promise<{ participant: ParticipantDTO; lessonId: string }> {
  if (!token || token.length > 200) throw new HttpError(401, "수업 참여 정보가 없습니다. 참여 코드를 다시 입력해 주세요.", "no_participant");
  const db = await getDb();
  const rows = await db.query("SELECT * FROM participants WHERE token_hash = $1", [hashSecret(token)]);
  const row = rows[0];
  if (!row) throw new HttpError(401, "수업 참여 정보가 만료되었습니다. 참여 코드를 다시 입력해 주세요.", "no_participant");
  return { participant: toParticipant(row), lessonId: row.lesson_id as string };
}

// ---------- 수업 / 질문 ----------

export interface NewCheck {
  prompt: string;
  criteria: string[];
  expectedMisconceptions: string[];
  askConfidence: boolean;
}

export async function createLesson(input: {
  title: string;
  subject: string;
  gradeLabel: string;
  learningGoal: string;
  check: NewCheck;
  isDemo?: boolean;
}): Promise<{ lesson: LessonDTO; teacherKey: string; checkId: string }> {
  const db = await getDb();
  const teacherKey = newSecret();
  const lessonId = newId();
  const checkId = newId();
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = newJoinCode();
    // 쓰기 발자국(wt_tasks)과 참여 코드가 겹치지 않게 한다 (같은 참여 화면에서 코드를 입력하므로)
    if ((await db.query("SELECT 1 FROM wt_tasks WHERE join_code=$1", [code])).length) continue;
    try {
      await db.tx(async (q) => {
        await q(
          `INSERT INTO lessons (id, join_code, teacher_key_hash, title, subject, grade_label, learning_goal, is_demo)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [lessonId, code, hashSecret(teacherKey), input.title, input.subject, input.gradeLabel, input.learningGoal, Boolean(input.isDemo)],
        );
        await q(
          `INSERT INTO checks (id, lesson_id, position, kind, prompt, criteria, expected_misconceptions, ask_confidence, status)
           VALUES ($1,$2,1,'diagnostic',$3,$4,$5,$6,'draft')`,
          [checkId, lessonId, input.check.prompt, JSON.stringify(toCriteria(input.check.criteria)), JSON.stringify(input.check.expectedMisconceptions), input.check.askConfidence],
        );
      });
      const lesson = (await db.query("SELECT * FROM lessons WHERE id=$1", [lessonId]))[0]!;
      return { lesson: toLesson(lesson), teacherKey, checkId };
    } catch (e) {
      if (isUniqueViolation(e, "join_code")) continue; // 참여 코드 충돌 시 재시도
      throw e;
    }
  }
  throw new HttpError(503, "참여 코드를 만들지 못했습니다. 다시 시도해 주세요.", "code_exhausted");
}

function toCriteria(texts: string[]): Criterion[] {
  return texts.map((text, i) => ({ id: `c${i + 1}`, text }));
}

function isUniqueViolation(e: unknown, hint: string): boolean {
  const err = e as { code?: string; message?: string; constraint?: string; detail?: string };
  if (err?.code !== "23505") return false;
  return [err.constraint, err.message, err.detail].some((s) => s?.includes(hint));
}

export async function addCheck(
  lessonId: string,
  input: NewCheck & { linkedCheckId: string | null; openNow: boolean; personalization?: { support: string; challenge: string } | null },
): Promise<CheckDTO> {
  const db = await getDb();
  if (input.linkedCheckId) {
    const linked = await db.query("SELECT id FROM checks WHERE id=$1 AND lesson_id=$2", [input.linkedCheckId, lessonId]);
    if (!linked[0]) throw new HttpError(400, "연결할 진단 질문을 찾을 수 없습니다.", "bad_link");
  }
  // 학생별 재평가: 지금 시점의 1차 판단(교사 수정 우선)으로 학생마다 그룹을 정해 저장한다
  let personalization: Personalization | null = null;
  if (input.personalization && input.linkedCheckId) {
    const rows = await db.query<{ participant_id: string; cat: Category }>(
      `SELECT r.participant_id, COALESCE(c.teacher_category, c.ai_category) AS cat
       FROM classifications c JOIN responses r ON r.id=c.response_id
       WHERE c.run_id = (SELECT id FROM analysis_runs WHERE check_id=$1 AND status='done' ORDER BY started_at DESC LIMIT 1)`,
      [input.linkedCheckId],
    );
    personalization = {
      support: input.personalization.support,
      challenge: input.personalization.challenge,
      assignments: assignGroups(rows.map((r) => ({ participantId: r.participant_id, category: r.cat }))),
    };
  }
  const id = newId();
  await db.tx(async (q) => {
    const [{ max }] = (await q("SELECT COALESCE(MAX(position),0) AS max FROM checks WHERE lesson_id=$1", [lessonId])) as { max: number }[];
    if (Number(max) >= 10) throw new HttpError(400, "한 수업에는 질문을 최대 10개까지 만들 수 있습니다.", "too_many_checks");
    if (input.openNow) {
      await q("UPDATE checks SET status='closed', closed_at=now() WHERE lesson_id=$1 AND status='open'", [lessonId]);
    }
    await q(
      `INSERT INTO checks (id, lesson_id, position, kind, prompt, criteria, expected_misconceptions, ask_confidence, status, linked_check_id, opened_at, personalization)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        id,
        lessonId,
        Number(max) + 1,
        input.linkedCheckId ? "reassessment" : "diagnostic",
        input.prompt,
        JSON.stringify(toCriteria(input.criteria)),
        JSON.stringify(input.expectedMisconceptions),
        input.askConfidence,
        input.openNow ? "open" : "draft",
        input.linkedCheckId,
        input.openNow ? new Date().toISOString() : null,
        personalization ? JSON.stringify(personalization) : null,
      ],
    );
  });
  await touchLesson(lessonId);
  return toCheck((await db.query("SELECT * FROM checks WHERE id=$1", [id]))[0]!);
}

/** 질문 상태 변경. 한 수업에서 동시에 열린 질문은 하나뿐이다. */
export async function setCheckStatus(lessonId: string, checkId: string, status: "draft" | "open" | "closed"): Promise<void> {
  const db = await getDb();
  await db.tx(async (q) => {
    const rows = await q("SELECT id FROM checks WHERE id=$1 AND lesson_id=$2", [checkId, lessonId]);
    if (!rows[0]) throw new HttpError(404, "질문을 찾을 수 없습니다.", "not_found");
    if (status === "open") {
      await q("UPDATE checks SET status='closed', closed_at=now() WHERE lesson_id=$1 AND status='open' AND id<>$2", [lessonId, checkId]);
      await q("UPDATE checks SET status='open', opened_at=COALESCE(opened_at, now()), closed_at=NULL WHERE id=$1", [checkId]);
    } else if (status === "closed") {
      await q("UPDATE checks SET status='closed', closed_at=now() WHERE id=$1", [checkId]);
    } else {
      await q("UPDATE checks SET status='draft' WHERE id=$1", [checkId]);
    }
  });
  await touchLesson(lessonId);
}

export async function updateLesson(lessonId: string, patch: { joinOpen?: boolean; title?: string }) {
  const db = await getDb();
  if (patch.joinOpen !== undefined) await db.query("UPDATE lessons SET join_open=$2 WHERE id=$1", [lessonId, patch.joinOpen]);
  if (patch.title !== undefined) await db.query("UPDATE lessons SET title=$2 WHERE id=$1", [lessonId, patch.title]);
  await touchLesson(lessonId);
}

export async function deleteLesson(lessonId: string): Promise<void> {
  const db = await getDb();
  await db.query("DELETE FROM lessons WHERE id=$1", [lessonId]);
}

async function touchLesson(lessonId: string) {
  const db = await getDb();
  await db.query("UPDATE lessons SET last_activity_at=now() WHERE id=$1", [lessonId]);
}

export async function getCheck(lessonId: string, checkId: string): Promise<CheckDTO> {
  if (!isUuid(checkId)) throw new HttpError(404, "질문을 찾을 수 없습니다.", "not_found");
  const db = await getDb();
  const rows = await db.query("SELECT * FROM checks WHERE id=$1 AND lesson_id=$2", [checkId, lessonId]);
  if (!rows[0]) throw new HttpError(404, "질문을 찾을 수 없습니다.", "not_found");
  return toCheck(rows[0]);
}

// ---------- 학생 참여 / 응답 ----------

export async function joinLesson(code: string, nickname: string, opts: { simulated?: boolean } = {}) {
  const db = await getDb();
  const rows = await db.query("SELECT * FROM lessons WHERE join_code=$1", [code]);
  const lesson = rows[0];
  if (!lesson) throw new HttpError(404, "참여 코드를 찾을 수 없습니다. 선생님 화면의 6자리 숫자를 다시 확인해 주세요.", "bad_code");
  if (!lesson.join_open) throw new HttpError(403, "선생님이 수업 참여를 마감했습니다.", "join_closed");
  const count = (await db.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM participants WHERE lesson_id=$1", [lesson.id]))[0]!.n;
  if (Number(count) >= 80) throw new HttpError(403, "이 수업의 참여 인원(최대 80명)이 가득 찼습니다.", "full");
  const token = newSecret();
  const id = newId();
  try {
    await db.query(
      "INSERT INTO participants (id, lesson_id, nickname, nickname_key, token_hash, is_simulated) VALUES ($1,$2,$3,$4,$5,$6)",
      [id, lesson.id, nickname, nicknameKey(nickname), hashSecret(token), Boolean(opts.simulated)],
    );
  } catch (e) {
    if (isUniqueViolation(e, "nickname")) {
      throw new HttpError(409, "같은 이름(별명)이 이미 참여 중입니다. 번호를 붙이는 등 다른 이름을 입력해 주세요.", "nickname_taken");
    }
    throw e;
  }
  await touchLesson(lesson.id as string);
  return { participantId: id, token, lessonId: lesson.id as string };
}

export async function getStudentState(participant: ParticipantDTO, lessonId: string): Promise<StudentState> {
  const db = await getDb();
  const lesson = (await db.query("SELECT title, join_open FROM lessons WHERE id=$1", [lessonId]))[0];
  if (!lesson) throw new HttpError(404, "수업이 삭제되었습니다.", "lesson_gone");
  // 학생에게는 현재 열린 질문(없으면 가장 최근에 닫힌 질문)만 보인다. 평가 기준·다른 학생 응답·분석 결과는 보내지 않는다.
  const checks = await db.query(
    `SELECT id, prompt, ask_confidence, kind, status, personalization FROM checks
     WHERE lesson_id=$1 AND status IN ('open','closed')
     ORDER BY (status='open') DESC, position DESC LIMIT 1`,
    [lessonId],
  );
  const c = checks[0];
  let myResponse: StudentState["myResponse"] = null;
  if (c) {
    const r = await db.query("SELECT text, confidence, updated_at FROM responses WHERE check_id=$1 AND participant_id=$2", [c.id, participant.id]);
    if (r[0]) myResponse = { text: r[0].text as string, confidence: (r[0].confidence as Confidence) ?? null, updatedAt: iso(r[0].updated_at)! };
  }
  const answered = (await db.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM responses WHERE participant_id=$1", [participant.id]))[0]!.n;
  return {
    lessonTitle: lesson.title as string,
    nickname: participant.nickname,
    joinOpen: Boolean(lesson.join_open),
    activeCheck: c
      ? { id: c.id as string, prompt: promptFor(c.prompt as string, parseJson<Personalization | null>(c.personalization, null), participant.id), askConfidence: Boolean(c.ask_confidence), kind: c.kind as CheckDTO["kind"], status: c.status as CheckDTO["status"] }
      : null,
    myResponse,
    answeredCount: Number(answered),
  };
}

/** 응답 저장 (같은 질문에 다시 제출하면 수정). 질문이 열려 있을 때만 허용. 중복 행은 UNIQUE 제약으로 원천 차단. */
export async function upsertResponse(participantId: string, lessonId: string, checkId: string, text: string, confidence: Confidence | null): Promise<ResponseDTO> {
  const db = await getDb();
  const check = (await db.query("SELECT status FROM checks WHERE id=$1 AND lesson_id=$2", [checkId, lessonId]))[0];
  if (!check) throw new HttpError(404, "질문을 찾을 수 없습니다.", "not_found");
  if (check.status !== "open") throw new HttpError(409, "이 질문은 답변이 마감되었습니다.", "check_closed");
  const id = newId();
  const rows = await db.query(
    `INSERT INTO responses (id, lesson_id, check_id, participant_id, text, confidence)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (check_id, participant_id) DO UPDATE SET text=EXCLUDED.text, confidence=EXCLUDED.confidence, updated_at=now()
     RETURNING *`,
    [id, lessonId, checkId, participantId, text, confidence],
  );
  await touchLesson(lessonId);
  return toResponse(rows[0]!);
}

// ---------- 교사 대시보드 상태 ----------

export async function getTeacherState(lessonId: string) {
  const db = await getDb();
  const lesson = toLesson((await db.query("SELECT * FROM lessons WHERE id=$1", [lessonId]))[0]!);
  const checks = (await db.query("SELECT * FROM checks WHERE lesson_id=$1 ORDER BY position", [lessonId])).map(toCheck);
  const participants = (await db.query("SELECT * FROM participants WHERE lesson_id=$1 ORDER BY created_at", [lessonId])).map(toParticipant);
  const responses = (await db.query("SELECT * FROM responses WHERE lesson_id=$1 ORDER BY created_at", [lessonId])).map(toResponse);
  const analyses = await getLatestRuns(lessonId);
  return { lesson, checks, participants, responses, analyses };
}

export async function getLatestRuns(lessonId: string): Promise<AnalysisRunDTO[]> {
  const db = await getDb();
  const runs = await db.query(
    `SELECT DISTINCT ON (check_id) * FROM analysis_runs WHERE lesson_id=$1 ORDER BY check_id, started_at DESC`,
    [lessonId],
  );
  const out: AnalysisRunDTO[] = [];
  for (const r of runs) out.push(await hydrateRun(r));
  return out;
}

async function hydrateRun(r: Row): Promise<AnalysisRunDTO> {
  const db = await getDb();
  const cls = r.status === "done" ? (await db.query("SELECT * FROM classifications WHERE run_id=$1", [r.id])).map(toClassification) : [];
  let status = r.status as AnalysisRunDTO["status"];
  let error = (r.error as string) ?? null;
  // 서버가 분석 도중 종료된 경우 (best-effort 백그라운드 작업) 영원히 '분석 중'으로 남지 않게 한다.
  if (status === "running" && Date.now() - new Date(r.started_at as string).getTime() > 4 * 60_000) {
    status = "error";
    error = "분석 시간이 초과되었습니다. 다시 시도해 주세요.";
  }
  return {
    id: r.id as string,
    checkId: r.check_id as string,
    source: r.source as AnalysisRunDTO["source"],
    model: (r.model as string) ?? null,
    promptVersion: r.prompt_version as string,
    status,
    error,
    summary: parseJson<AnalysisSummary | null>(r.summary, null),
    startedAt: iso(r.started_at)!,
    finishedAt: iso(r.finished_at),
    durationMs: r.duration_ms === null || r.duration_ms === undefined ? null : Number(r.duration_ms),
    responseCount: Number(r.response_count),
    classifications: cls,
  };
}

export async function getRun(lessonId: string, runId: string): Promise<AnalysisRunDTO> {
  if (!isUuid(runId)) throw new HttpError(404, "분석 결과를 찾을 수 없습니다.", "not_found");
  const db = await getDb();
  const r = (await db.query("SELECT * FROM analysis_runs WHERE id=$1 AND lesson_id=$2", [runId, lessonId]))[0];
  if (!r) throw new HttpError(404, "분석 결과를 찾을 수 없습니다.", "not_found");
  return hydrateRun(r);
}

export async function getResponsesForCheck(checkId: string): Promise<ResponseDTO[]> {
  const db = await getDb();
  return (await db.query("SELECT * FROM responses WHERE check_id=$1 ORDER BY created_at", [checkId])).map(toResponse);
}

// ---------- 분석 실행 기록 ----------

export async function startRun(lessonId: string, checkId: string, source: AnalysisRunDTO["source"], model: string | null, promptVersion: string, responseCount: number): Promise<string> {
  const db = await getDb();
  const id = newId();
  await db.query(
    `INSERT INTO analysis_runs (id, lesson_id, check_id, source, model, prompt_version, status, response_count)
     VALUES ($1,$2,$3,$4,$5,$6,'running',$7)`,
    [id, lessonId, checkId, source, model, promptVersion, responseCount],
  );
  return id;
}

export async function hasRunningRun(checkId: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db.query("SELECT 1 FROM analysis_runs WHERE check_id=$1 AND status='running' AND started_at > now() - interval '4 minutes'", [checkId]);
  return rows.length > 0;
}

export interface ClassificationInsert {
  responseId: string;
  responseUpdatedAt: string;
  aiCategory: Category;
  aiConfidence: "high" | "medium" | "low";
  criteria: unknown;
  evidence: string[];
  rationale: string;
  flags: string[];
  patternKeys: string[];
}

export async function finishRun(runId: string, checkId: string, summary: AnalysisSummary, items: ClassificationInsert[], usage: unknown, durationMs: number): Promise<void> {
  const db = await getDb();
  await db.tx(async (q) => {
    // 이전 분석에서 교사가 수정한 분류를, 그 사이 학생이 답을 고치지 않았다면 이어받는다.
    const prior = await q(
      `SELECT c.response_id, c.teacher_category, c.teacher_note, c.reviewed_at, c.response_updated_at
       FROM classifications c JOIN analysis_runs r ON r.id=c.run_id
       WHERE r.check_id=$1 AND r.id<>$2 AND c.teacher_category IS NOT NULL
       ORDER BY c.reviewed_at DESC`,
      [checkId, runId],
    );
    const carry = new Map<string, Row>();
    for (const p of prior) if (!carry.has(p.response_id as string)) carry.set(p.response_id as string, p);
    for (const it of items) {
      const p = carry.get(it.responseId);
      const keep = p && new Date(p.response_updated_at as string).getTime() === new Date(it.responseUpdatedAt).getTime();
      await q(
        `INSERT INTO classifications (id, run_id, response_id, response_updated_at, ai_category, ai_confidence, criteria, evidence, rationale, flags, pattern_keys, teacher_category, teacher_note, reviewed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          newId(),
          runId,
          it.responseId,
          it.responseUpdatedAt,
          it.aiCategory,
          it.aiConfidence,
          JSON.stringify(it.criteria),
          JSON.stringify(it.evidence),
          it.rationale,
          JSON.stringify(it.flags),
          JSON.stringify(it.patternKeys),
          keep ? p!.teacher_category : null,
          keep ? p!.teacher_note : null,
          keep ? p!.reviewed_at : null,
        ],
      );
    }
    await q(
      `UPDATE analysis_runs SET status='done', summary=$2, usage=$3, finished_at=now(), duration_ms=$4 WHERE id=$1`,
      [runId, JSON.stringify(summary), JSON.stringify(usage ?? null), Math.round(durationMs)],
    );
  });
}

export async function failRun(runId: string, message: string, durationMs: number): Promise<void> {
  const db = await getDb();
  await db.query("UPDATE analysis_runs SET status='error', error=$2, finished_at=now(), duration_ms=$3 WHERE id=$1", [runId, message, Math.round(durationMs)]);
}

export async function countRuns(filter: { lessonId?: string; sinceHours?: number; source?: string }): Promise<number> {
  const db = await getDb();
  const conds: string[] = [];
  const params: unknown[] = [];
  if (filter.lessonId) {
    params.push(filter.lessonId);
    conds.push(`lesson_id=$${params.length}`);
  }
  if (filter.sinceHours) {
    params.push(filter.sinceHours);
    conds.push(`started_at > now() - make_interval(hours => $${params.length}::int)`);
  }
  if (filter.source) {
    params.push(filter.source);
    conds.push(`source=$${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  return Number((await db.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM analysis_runs ${where}`, params))[0]!.n);
}

// ---------- 교사 검토 ----------

export async function overrideClassification(lessonId: string, classificationId: string, teacherCategory: Category | null, teacherNote: string | null | undefined) {
  if (!isUuid(classificationId)) throw new HttpError(404, "분류 결과를 찾을 수 없습니다.", "not_found");
  const db = await getDb();
  const rows = await db.query(
    `UPDATE classifications c SET teacher_category=$3, teacher_note=COALESCE($4, c.teacher_note), reviewed_at=now()
     FROM analysis_runs r WHERE c.id=$1 AND c.run_id=r.id AND r.lesson_id=$2 RETURNING c.*`,
    [classificationId, lessonId, teacherCategory, teacherNote ?? null],
  );
  if (!rows[0]) throw new HttpError(404, "분류 결과를 찾을 수 없습니다.", "not_found");
  return toClassification(rows[0]);
}

export async function setRecommendationStatus(lessonId: string, runId: string, recId: string, status: "suggested" | "selected" | "dismissed") {
  const run = await getRun(lessonId, runId);
  if (!run.summary) throw new HttpError(409, "분석이 아직 끝나지 않았습니다.", "not_ready");
  const rec = run.summary.recommendations.find((r) => r.id === recId);
  if (!rec) throw new HttpError(404, "추천 활동을 찾을 수 없습니다.", "not_found");
  rec.status = status;
  const db = await getDb();
  await db.query("UPDATE analysis_runs SET summary=$2 WHERE id=$1", [runId, JSON.stringify(run.summary)]);
  return run.summary;
}

// ---------- 데모 정리 ----------

/** 오래된 데모 수업과 일정 기간 활동이 없는 수업을 삭제한다 (개인정보 최소 보관). */
export async function cleanupExpired(): Promise<number> {
  const db = await getDb();
  const demoHours = Number(process.env.DEMO_RETENTION_HOURS ?? 24);
  const lessonDays = Number(process.env.LESSON_RETENTION_DAYS ?? 30);
  const rows = await db.query(
    `DELETE FROM lessons WHERE (is_demo AND last_activity_at < now() - make_interval(hours => $1::int))
       OR (last_activity_at < now() - make_interval(days => $2::int)) RETURNING id`,
    [demoHours, lessonDays],
  );
  // 쓰기 발자국 과제도 같은 기준으로 정리한다 (학생·글·기록은 ON DELETE CASCADE)
  const wt = await db.query(
    `DELETE FROM wt_tasks WHERE (is_demo AND last_activity_at < now() - make_interval(hours => $1::int))
       OR (last_activity_at < now() - make_interval(days => $2::int)) RETURNING id`,
    [demoHours, lessonDays],
  );
  return rows.length + wt.length;
}
