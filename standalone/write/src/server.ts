/**
 * 브라우저 안의 가상 서버: /api/write/* 요청을 실제 서비스의 라우트 핸들러(src/app/api/write/**)에 그대로 넘긴다.
 * 데이터 저장만 memRepo.ts(localStorage)로 바뀌고, 검증·권한·가드·지표·요약 로직은 실제 코드다.
 */
import * as demo from "@/app/api/write/demo/route";
import * as join from "@/app/api/write/join/route";
import * as meAi from "@/app/api/write/me/ai/route";
import * as meConsent from "@/app/api/write/me/consent/route";
import * as me from "@/app/api/write/me/route";
import * as meSubmit from "@/app/api/write/me/submit/route";
import * as meSync from "@/app/api/write/me/sync/route";
import * as task from "@/app/api/write/tasks/[taskId]/route";
import * as review from "@/app/api/write/tasks/[taskId]/students/[studentId]/review/route";
import * as student from "@/app/api/write/tasks/[taskId]/students/[studentId]/route";
import * as viva from "@/app/api/write/tasks/[taskId]/students/[studentId]/viva/route";
import * as feedback from "@/app/api/write/tasks/[taskId]/students/[studentId]/feedback/route";
import * as summary from "@/app/api/write/tasks/[taskId]/summary/route";
import * as tasks from "@/app/api/write/tasks/route";
import * as templates from "@/app/api/write/templates/route";

type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
type Mod = Partial<Record<"GET" | "POST" | "PATCH" | "PUT" | "DELETE", unknown>>;
const ROUTES: [RegExp, string[], Mod][] = [
  [/^\/api\/write\/demo$/, [], demo],
  [/^\/api\/write\/join$/, [], join],
  [/^\/api\/write\/me\/ai$/, [], meAi],
  [/^\/api\/write\/me\/consent$/, [], meConsent],
  [/^\/api\/write\/me\/submit$/, [], meSubmit],
  [/^\/api\/write\/me\/sync$/, [], meSync],
  [/^\/api\/write\/me$/, [], me],
  [/^\/api\/write\/templates$/, [], templates],
  [/^\/api\/write\/tasks$/, [], tasks],
  [/^\/api\/write\/tasks\/([^/]+)\/summary$/, ["taskId"], summary],
  [/^\/api\/write\/tasks\/([^/]+)\/students\/([^/]+)\/review$/, ["taskId", "studentId"], review],
  [/^\/api\/write\/tasks\/([^/]+)\/students\/([^/]+)\/viva$/, ["taskId", "studentId"], viva],
  [/^\/api\/write\/tasks\/([^/]+)\/students\/([^/]+)\/feedback$/, ["taskId", "studentId"], feedback],
  [/^\/api\/write\/tasks\/([^/]+)\/students\/([^/]+)$/, ["taskId", "studentId"], student],
  [/^\/api\/write\/tasks\/([^/]+)$/, ["taskId"], task],
];

const listeners = new Set<() => void>();
export const onServerChange = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));

export function installServer() {
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, "https://writetrail.example");
    if (!url.pathname.startsWith("/api/")) return original(input, init);
    const method = (init?.method ?? "GET").toUpperCase() as keyof Mod;
    // 실제 네트워크처럼 아주 짧은 지연
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 60));
    for (const [re, names, mod] of ROUTES) {
      const m = url.pathname.match(re);
      if (!m) continue;
      const fn = mod[method] as Handler | undefined;
      if (!fn) return Response.json({ error: "허용되지 않는 요청입니다.", code: "method" }, { status: 405 });
      const params: Record<string, string> = {};
      names.forEach((n, i) => (params[n] = decodeURIComponent(m[i + 1]!)));
      const req = new Request(url.href, { method, headers: init?.headers, body: method === "GET" ? undefined : (init?.body ?? undefined) });
      const res = await fn(req, { params: Promise.resolve(params) });
      if (method !== "GET") listeners.forEach((l) => l());
      return res;
    }
    return Response.json({ error: "이 체험판에서는 열 수 없는 기능입니다.", code: "not_found" }, { status: 404 });
  };
}
