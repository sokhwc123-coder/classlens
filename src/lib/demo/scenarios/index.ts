// 데모 시나리오 목록 (모두 가상 데이터). 서버 데모와 단독 실행 데모가 같은 목록을 쓴다.
import { PRESENT_PERFECT_SCENARIO, type DemoScenario } from "../data";
import { findTemplate, templateForPrompt, type LessonTemplate } from "../../templates";
import { CONDITIONAL_SCENARIO } from "./first-second-conditional";
import { RELATIVE_SCENARIO } from "./relative-restrictive";
import { REMEMBER_SCENARIO } from "./remember-to-ing";

/** 모두 고1 영어 수업. 라이브러리 순서(핵심 → 심화)와 같게 */
export const DEMO_SCENARIOS: DemoScenario[] = [PRESENT_PERFECT_SCENARIO, RELATIVE_SCENARIO, REMEMBER_SCENARIO, CONDITIONAL_SCENARIO];
export const DEFAULT_SCENARIO_ID = PRESENT_PERFECT_SCENARIO.templateId;

export function findScenario(id: string | null | undefined): DemoScenario | undefined {
  return DEMO_SCENARIOS.find((s) => s.templateId === id);
}

export function scenarioTemplate(s: DemoScenario): LessonTemplate {
  return findTemplate(s.templateId)!;
}

/**
 * 질문 문장으로 시나리오를 찾는다. 재평가 질문이면 진단 질문 문장(basePrompt)으로 찾는다.
 * 데모 수업의 질문은 템플릿 그대로 만들어지므로 문장이 일치한다. 찾지 못하면 기본(현재완료).
 */
export function scenarioForPrompt(basePrompt: string): DemoScenario {
  const t = templateForPrompt(basePrompt);
  return (t && findScenario(t.id)) ?? PRESENT_PERFECT_SCENARIO;
}
