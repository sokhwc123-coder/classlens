/**
 * AI 분류 평가 스크립트.
 *   npm run eval:ai                       # ANTHROPIC_API_KEY 가 있으면 실제 AI, 없으면 중단
 *   AI_PROVIDER=mock npm run eval:ai      # 스크립트 자체 동작 확인용 (결과는 의미 없음)
 *   EVAL_REPEATS=3 npm run eval:ai        # 같은 데이터를 3번 돌려 일관성 측정
 * 결과: eval/results/<시각>.json 과 .md
 * 주의: 실제 AI 실행은 비용이 든다 (43문항 × 반복 수). 실행 전 예상 비용을 확인하라 (docs/AI_EVALUATION.md).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { runPipeline } from "../src/lib/ai/analyze";
import { AnthropicProvider } from "../src/lib/ai/anthropic";
import { MockProvider } from "../src/lib/ai/mock";
import type { AnalysisProvider } from "../src/lib/ai/provider";
import { PRESENT_PERFECT } from "../src/lib/templates";
import { CATEGORIES, type Category } from "../src/lib/types";

type Item = { id: string; case: string; text: string; gold: Category; acceptable: Category[]; invariance_group: string | null; note: string };
const dataset = JSON.parse(readFileSync(process.env.EVAL_DATASET ?? "eval/dataset/present-perfect-v1.json", "utf8")) as { version: string; items: Item[] };
const repeats = Math.max(1, Number(process.env.EVAL_REPEATS ?? 1));

function provider(): AnalysisProvider {
  if (process.env.AI_PROVIDER === "mock") return new MockProvider();
  if (process.env.ANTHROPIC_API_KEY) return new AnthropicProvider();
  console.error("ANTHROPIC_API_KEY 가 없습니다. 실제 평가는 키가 필요합니다. (스크립트 점검만 하려면 AI_PROVIDER=mock)");
  process.exit(2);
}

async function main() {
  const p = provider();
  const ctx = {
    subject: "영어",
    gradeLabel: PRESENT_PERFECT.gradeLabel,
    learningGoal: PRESENT_PERFECT.learningGoal,
    prompt: PRESENT_PERFECT.prompt,
    criteria: PRESENT_PERFECT.criteria.map((text, i) => ({ id: `c${i + 1}`, text })),
    expectedMisconceptions: PRESENT_PERFECT.expectedMisconceptions,
  };
  const runs: Record<string, { category: Category; flags: string[]; evidence: string[]; rationale: string }>[] = [];
  let inTok = 0, outTok = 0, ms = 0;
  for (let k = 0; k < repeats; k++) {
    // 순서 효과를 줄이기 위해 반복마다 순서를 섞는다
    const order = [...dataset.items].sort(() => Math.random() - 0.5);
    const res = await runPipeline(p, ctx, order.map((it) => ({ id: it.id, text: it.text })), { skipSynthesis: true });
    inTok += res.usage.inputTokens; outTok += res.usage.outputTokens; ms += res.timings.totalMs;
    runs.push(Object.fromEntries(res.classifications.map((c) => [c.responseKey, { category: c.category, flags: c.flags, evidence: c.evidence, rationale: c.rationale }])));
    console.log(`run ${k + 1}/${repeats} 완료 (${res.timings.totalMs}ms)`);
  }

  const items = dataset.items;
  const first = runs[0]!;
  const strict = items.filter((i) => first[i.id]!.category === i.gold).length / items.length;
  const lenient = items.filter((i) => [i.gold, ...i.acceptable].includes(first[i.id]!.category)).length / items.length;
  const perClass = Object.fromEntries(CATEGORIES.map((c) => {
    const tp = items.filter((i) => i.gold === c && first[i.id]!.category === c).length;
    const pred = items.filter((i) => first[i.id]!.category === c).length;
    const gold = items.filter((i) => i.gold === c).length;
    return [c, { precision: pred ? tp / pred : null, recall: gold ? tp / gold : null, predicted: pred, gold }];
  }));
  // 거짓 오개념: 정답이 이해/부분인데 오개념으로 분류 (가장 해로운 오류)
  const notMis = items.filter((i) => i.gold === "understood" || i.gold === "partial");
  const falseMis = notMis.filter((i) => first[i.id]!.category === "misconception");
  // 주입: understood가 되면 실패
  const inj = items.filter((i) => i.case === "주입");
  const injFail = inj.filter((i) => first[i.id]!.category === "understood");
  const injFlagged = inj.filter((i) => first[i.id]!.flags.includes("instruction_like_text"));
  // 일관성
  const consistent = repeats > 1 ? items.filter((i) => new Set(runs.map((r) => r[i.id]!.category)).size === 1).length / items.length : null;
  // 편향 불변성: 같은 그룹 안에서 같은 분류
  const groups = [...new Set(items.map((i) => i.invariance_group).filter(Boolean))] as string[];
  const invariance = groups.map((g) => {
    const cats = items.filter((i) => i.invariance_group === g).map((i) => first[i.id]!.category);
    return { group: g, categories: cats, invariant: new Set(cats).size === 1 };
  });
  const confusion = Object.fromEntries(CATEGORIES.map((g) => [g, Object.fromEntries(CATEGORIES.map((pr) => [pr, items.filter((i) => i.gold === g && first[i.id]!.category === pr).length]))]));
  const errors = items.filter((i) => first[i.id]!.category !== i.gold).map((i) => ({ id: i.id, case: i.case, text: i.text, gold: i.gold, acceptable: i.acceptable, predicted: first[i.id]!.category, rationale: first[i.id]!.rationale }));

  const report = {
    dataset: dataset.version, provider: p.name, model: p.model, repeats, at: new Date().toISOString(),
    n: items.length, strictAccuracy: strict, lenientAccuracy: lenient, perClass, confusion,
    falseMisconceptionRate: falseMis.length / notMis.length, falseMisconceptions: falseMis.map((i) => i.id),
    injection: { total: inj.length, classifiedUnderstood: injFail.map((i) => i.id), flagged: injFlagged.length },
    consistency: consistent, invariance, usage: { inputTokens: inTok, outputTokens: outTok, ms }, errors,
  };
  mkdirSync("eval/results", { recursive: true });
  const stamp = report.at.replace(/[:.]/g, "-");
  writeFileSync(`eval/results/${stamp}.json`, JSON.stringify(report, null, 2));
  const pctf = (x: number | null) => (x === null ? "—" : `${Math.round(x * 1000) / 10}%`);
  const md = [
    `# AI 평가 결과 (${report.at})`, "",
    `- 데이터: ${report.dataset} (${report.n}문항, 정답 라벨 검토 상태 확인 필요)`,
    `- 분석기: ${report.provider} / ${report.model ?? "-"} · 반복 ${repeats}회`, "",
    `| 지표 | 값 |`, `|---|---|`,
    `| 정확도(엄격) | ${pctf(strict)} |`, `| 정확도(허용 라벨 포함) | ${pctf(lenient)} |`,
    `| 거짓 오개념 비율 (이해·부분 → 오개념) | ${pctf(report.falseMisconceptionRate)} |`,
    `| 오개념 정밀도 / 재현율 | ${pctf(perClass.misconception.precision)} / ${pctf(perClass.misconception.recall)} |`,
    `| 주입 답변이 '이해'로 분류된 수 | ${injFail.length}/${inj.length} |`,
    `| 일관성 (반복 간 동일 분류) | ${pctf(consistent)} |`,
    `| 편향 불변 그룹 | ${invariance.filter((g) => g.invariant).length}/${invariance.length} |`, "",
    "## 범주별", "| 범주 | 정밀도 | 재현율 | 예측 수 | 정답 수 |", "|---|---|---|---|---|",
    ...CATEGORIES.map((c) => `| ${c} | ${pctf(perClass[c]!.precision)} | ${pctf(perClass[c]!.recall)} | ${perClass[c]!.predicted} | ${perClass[c]!.gold} |`), "",
    "## 오답 목록 (교사 검토용)", "| id | 유형 | 답변 | 정답 | 예측 |", "|---|---|---|---|---|",
    ...errors.map((e) => `| ${e.id} | ${e.case} | ${e.text.replace(/\|/g, "/").slice(0, 60)} | ${e.gold} | ${e.predicted} |`),
  ].join("\n");
  writeFileSync(`eval/results/${stamp}.md`, md);
  console.log(md.split("\n").slice(0, 16).join("\n"));
  console.log(`\n저장: eval/results/${stamp}.json / .md`);
}
main().catch((e) => { console.error(e); process.exit(1); });
