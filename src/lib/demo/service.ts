import "server-only";
import { getDb } from "../db";
import { HttpError } from "../http";
import * as repo from "../repo";
import { hashSecret, newId, newSecret, nicknameKey } from "../security";
import type { AnalysisSummary, CheckDTO, LessonDTO } from "../types";
import type { DemoItem, DemoScenario } from "./data";
import { DEFAULT_SCENARIO_ID, findScenario, scenarioForPrompt, scenarioTemplate } from "./scenarios";

export const PRECOMPUTED_LABEL = "precomputed-demo-v1";

export async function createDemoLesson(scenarioId?: string) {
  const scenario = findScenario(scenarioId ?? DEFAULT_SCENARIO_ID);
  if (!scenario) throw new HttpError(400, "없는 데모 수업입니다.", "bad_scenario");
  const t = scenarioTemplate(scenario);
  await repo.cleanupExpired().catch(() => 0);
  const created = await repo.createLesson({
    title: scenario.title,
    subject: "영어",
    gradeLabel: scenario.gradeLabel,
    learningGoal: t.learningGoal,
    check: {
      prompt: t.prompt,
      criteria: t.criteria,
      expectedMisconceptions: t.expectedMisconceptions,
      askConfidence: true,
    },
    isDemo: true,
  });
  return created;
}

/** 이 질문이 어느 시나리오의 몇 번째 라운드인지: 연결된 진단이 있으면 재평가, 시나리오는 진단 질문 문장으로 찾는다 */
async function roundFor(lesson: LessonDTO, check: CheckDTO): Promise<{ scenario: DemoScenario; items: DemoItem[]; isRound2: boolean }> {
  const isRound2 = Boolean(check.linkedCheckId);
  const base = isRound2 ? await repo.getCheck(lesson.id, check.linkedCheckId!).catch(() => check) : check;
  const scenario = scenarioForPrompt(base.prompt);
  return { scenario, items: isRound2 ? scenario.round2 : scenario.round1, isRound2 };
}

/**
 * 가상 학생 응답을 n개 추가한다 (교사 화면에서 실시간으로 들어오는 모습을 보여주기 위함).
 * 데모 수업에서만 허용된다.
 */
export async function simulateResponses(lesson: LessonDTO, check: CheckDTO, n: number): Promise<{ added: number; remaining: number }> {
  if (!lesson.isDemo) throw new HttpError(403, "가상 응답은 데모 수업에서만 사용할 수 있습니다.", "not_demo");
  if (check.status !== "open") throw new HttpError(409, "질문이 열려 있을 때만 응답을 받을 수 있습니다.", "check_closed");
  const db = await getDb();
  const { items } = await roundFor(lesson, check);
  const existing = await db.query<{ nickname: string }>(
    `SELECT p.nickname FROM responses r JOIN participants p ON p.id=r.participant_id WHERE r.check_id=$1 AND p.is_simulated`,
    [check.id],
  );
  const done = new Set(existing.map((e) => e.nickname));
  const todo = items.filter((i) => !done.has(i.nickname)).slice(0, Math.max(1, Math.min(n, 30)));
  for (const item of todo) {
    let p = (await db.query<{ id: string }>("SELECT id FROM participants WHERE lesson_id=$1 AND nickname_key=$2", [lesson.id, nicknameKey(item.nickname)]))[0];
    if (!p) {
      const id = newId();
      try {
        await db.query(
          "INSERT INTO participants (id, lesson_id, nickname, nickname_key, token_hash, is_simulated) VALUES ($1,$2,$3,$4,$5,TRUE)",
          [id, lesson.id, item.nickname, nicknameKey(item.nickname), hashSecret(newSecret())],
        );
        p = { id };
      } catch {
        // 실제 참여자가 같은 이름을 쓰는 경우: 가상 학생 이름 뒤에 표시를 붙인다
        const alt = `${item.nickname}(가상)`;
        await db.query(
          "INSERT INTO participants (id, lesson_id, nickname, nickname_key, token_hash, is_simulated) VALUES ($1,$2,$3,$4,$5,TRUE) ON CONFLICT DO NOTHING",
          [id, lesson.id, alt, nicknameKey(alt), hashSecret(newSecret())],
        );
        p = (await db.query<{ id: string }>("SELECT id FROM participants WHERE lesson_id=$1 AND nickname_key=$2", [lesson.id, nicknameKey(alt)]))[0]!;
      }
    }
    await repo.upsertResponse(p.id, lesson.id, check.id, item.text, item.confidence);
  }
  return { added: todo.length, remaining: items.length - done.size - todo.length };
}

/** 사전 작성된 예시 분석을 적용한다 (실제 AI 출력이 아님). */
export async function applyPrecomputed(lesson: LessonDTO, check: CheckDTO): Promise<string> {
  if (!lesson.isDemo) throw new HttpError(403, "사전 분석은 데모 수업에서만 사용할 수 있습니다.", "not_demo");
  const db = await getDb();
  const rows = await db.query<{ id: string; text: string; updated_at: string; nickname: string; is_simulated: boolean }>(
    `SELECT r.id, r.text, r.updated_at, p.nickname, p.is_simulated FROM responses r JOIN participants p ON p.id=r.participant_id WHERE r.check_id=$1`,
    [check.id],
  );
  if (rows.length === 0) throw new HttpError(400, "분석할 답변이 아직 없습니다.", "no_responses");
  const { scenario, items, isRound2 } = await roundFor(lesson, check);
  const base = isRound2 ? scenario.round2Summary : scenario.round1Summary;

  const byNick = new Map(items.map((i) => [i.nickname, i]));
  const keysByResponse = new Map<string, string[]>();
  const classifications = rows.map((r) => {
    const item = r.is_simulated ? byNick.get(r.nickname) : undefined;
    if (item && item.text === r.text) {
      keysByResponse.set(r.id, item.patterns);
      return {
        responseId: r.id,
        responseUpdatedAt: new Date(r.updated_at).toISOString(),
        aiCategory: item.category,
        aiConfidence: item.aiConfidence,
        criteria: item.ratings.map((rating, idx) => ({
          criterionId: `c${idx + 1}`,
          rating,
          evidence: rating === "not_evident" ? "" : item.quotes[0] ?? "",
        })),
        evidence: item.quotes,
        rationale: item.rationale,
        flags: item.flags,
        patternKeys: item.patterns,
      };
    }
    // 심사위원·사용자가 직접 참여해 쓴 답변은 사전 분석 대상이 아니다
    return {
      responseId: r.id,
      responseUpdatedAt: new Date(r.updated_at).toISOString(),
      aiCategory: "insufficient" as const,
      aiConfidence: "low" as const,
      criteria: check.criteria.map((_, i) => i + 1).map((n) => ({ criterionId: `c${n}`, rating: "not_evident" as const, evidence: "" })),
      evidence: [],
      rationale: "직접 참여해 작성한 답변은 사전 작성된 예시 분석에 포함되어 있지 않습니다. 실제 AI 분석이 연결된 환경에서 분석할 수 있습니다. 교사 판단으로 분류를 지정해 보세요.",
      flags: ["not_in_precomputed"],
      patternKeys: [],
    };
  });

  // 실제로 받은 답변 기준으로 패턴 구성원을 다시 계산한다 (2명 미만 패턴은 표시하지 않음 — AI 경로의 S1 규칙과 동일)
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
  const recommendations = base.recommendations
    .map((r) => ({ ...r, steps: [...r.steps], examples: [...r.examples], ccqs: [...r.ccqs], targetPatternKeys: r.targetPatternKeys.filter((k) => kept.has(k)) }))
    .filter((r) => r.targetPatternKeys.length > 0);

  // 요약 문장의 숫자는 전체 가상 응답 기준으로 쓰여 있다. 일부만 받은 경우 실제 개수로 다시 쓴다.
  const matched = keysByResponse.size;
  const extras = rows.length - matched;
  let classSummary = base.classSummary;
  if (matched !== items.length) {
    const n = (c: string) => classifications.filter((x) => x.aiCategory === c).length;
    classSummary = `지금까지 받은 답변 ${rows.length}개 기준입니다. 개념 이해 ${n("understood")}명, 부분 이해 ${n("partial")}명, 오개념 의심 ${n("misconception")}명, 판단 보류 ${n("insufficient")}명입니다. (가상 응답 ${items.length}개 중 ${matched}개만 받은 상태라 사전 작성된 전체 요약 대신 개수만 표시합니다.)`;
  } else if (extras > 0) {
    classSummary += ` 직접 참여해 작성한 답변 ${extras}개는 사전 분석 대상이 아니어서 '판단 보류'로 표시됩니다.`;
  }

  const summary: AnalysisSummary = {
    classSummary,
    patterns,
    recommendations,
    reassessmentDraft: isRound2 ? null : { prompt: scenarioTemplate(scenario).reassessment.prompt, note: scenario.reassessNote },
  };

  const runId = await repo.startRun(lesson.id, check.id, "precomputed", PRECOMPUTED_LABEL, "demo", rows.length);
  // 분석 대기 화면을 잠깐 보여주는 것이 자연스럽지만, 사전 분석이므로 지연을 꾸며내지 않는다.
  await repo.finishRun(runId, check.id, summary, classifications, null, 0);
  return runId;
}
