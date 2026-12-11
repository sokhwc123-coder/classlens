import "server-only";
import { z } from "zod";

/** 사용자에게 보여줄 수 있는 한국어 메시지를 가진 오류 */
export class HttpError extends Error {
  constructor(
    public status: number,
    public userMessage: string,
    public code: string = "error",
  ) {
    super(userMessage);
  }
}

export function json(data: unknown, init?: number | ResponseInit): Response {
  const base: ResponseInit = typeof init === "number" ? { status: init } : init ?? {};
  return Response.json(data, {
    ...base,
    headers: { "Cache-Control": "no-store", ...(base.headers ?? {}) },
  });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) {
    return json({ error: e.userMessage, code: e.code }, e.status);
  }
  if (e instanceof z.ZodError) {
    const first = e.issues[0];
    return json({ error: first?.message ?? "입력값을 확인해 주세요.", code: "invalid_input" }, 400);
  }
  console.error("[classlens] unexpected error", e);
  return json({ error: "일시적인 서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.", code: "server_error" }, 500);
}

/** 라우트 핸들러 공통 래퍼: 예외를 사용자 친화적인 JSON 응답으로 변환 */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export async function readJson(req: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "요청 내용이 너무 깁니다.", "too_large");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "요청 형식이 올바르지 않습니다.", "bad_json");
  }
}

export function tooMany(retryAfterSec: number): HttpError {
  return new HttpError(429, `요청이 너무 많습니다. ${retryAfterSec}초 후 다시 시도해 주세요.`, "rate_limited");
}
