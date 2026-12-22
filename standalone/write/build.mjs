// 쓰기 발자국 체험판 빌드: 실제 화면·API 라우트·서비스 코드(src/)를 그대로 묶고, DB 대신 브라우저 저장소(memRepo)를 넣어 HTML 파일 하나로 만든다.
// 실행: node standalone/write/build.mjs  →  standalone/WriteTrail-Demo.html
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const require = createRequire(path.join(root, "package.json"));
const esbuild = require("esbuild");
const { compile, optimize } = require("@tailwindcss/node");
const { Scanner } = require("@tailwindcss/oxide");

const FAKE_ORIGIN = "https://writetrail.example";

// 1) 서버 전용 모듈 → 브라우저용 대체 (원본 파일은 바꾸지 않는다)
const swaps = {
  "src/lib/write/repo.ts": "src/memRepo.ts",
  "src/lib/security.ts": "src/security.ts",
  "src/lib/auth.ts": "src/shims/auth.ts",
  "src/lib/repo.ts": "src/shims/libRepo.ts",
  "src/lib/write/ai/anthropic.ts": "src/shims/anthropic.ts",
};

// 2) 빌드 시점 문구 치환
const replacements = [
  { file: "src/components/write/student/Workspace.tsx", from: "window.scrollTo({ top: 0 });", to: "window.__wtScroll();" },
  { file: "src/components/write/teacher/TaskDashboard.tsx", from: 'sub="새 탭에서 2분만 써 보고', to: 'sub="오른쪽 학생 화면에서 2분만 써 보고' },
  { file: "src/components/write/teacher/TaskDashboard.tsx", from: '<span className="ml-1 text-xs font-normal text-ink-3">(새 탭)</span>', to: '<span className="ml-1 text-xs font-normal text-ink-3">(학생 화면)</span>' },
  { file: "src/components/write/teacher/common.tsx", from: 'mock: { label: "테스트용 (AI 아님)"', to: 'mock: { label: "체험용 규칙 응답 (AI 아님)"' },
];

// 3) 학생 화면은 휴대폰 틀(좁은 영역) 안에 그려지므로, 화면 폭 기준(sm/md/lg)을 그 영역 폭 기준(컨테이너 쿼리)으로 바꾼다
const STUDENT_DIRS = ["src/components/write/student/"];
const toContainer = (code) =>
  code.replace(/(?<=["'`\s])(sm|md|lg|xl):/g, (_, bp) => ({ sm: "@xl:", md: "@3xl:", lg: "@5xl:", xl: "@6xl:" })[bp]);
const transformed = new Map(); // Tailwind 가 바뀐 클래스 이름을 보도록 따로 모아 둔다

const used = new Set();
const plugin = {
  name: "writetrail-standalone",
  setup(b) {
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: path.join(root, "standalone/src/shims/next-link.tsx") }));
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: path.join(root, "standalone/src/shims/next-navigation.ts") }));
    b.onResolve({ filter: /^server-only$/ }, () => ({ path: path.join(root, "standalone/src/shims/server-only.ts") }));
    b.onResolve({ filter: /^@\// }, (args) => b.resolve("./" + args.path.slice(2), { resolveDir: path.join(root, "src"), kind: args.kind }));
    b.onLoad({ filter: /\.(ts|tsx)$/ }, (args) => {
      const rel = path.relative(root, args.path).split(path.sep).join("/");
      if (swaps[rel]) {
        const p = path.join(here, swaps[rel]);
        used.add("swap:" + rel);
        return { contents: readFileSync(p, "utf8"), loader: "ts", resolveDir: path.dirname(p) };
      }
      if (!rel.startsWith("src/")) return undefined;
      let code = readFileSync(args.path, "utf8");
      for (const r of replacements) {
        if (r.file !== rel) continue;
        if (!code.includes(r.from)) throw new Error(`치환 대상을 찾지 못함: ${rel}: ${r.from}`);
        code = code.replace(r.from, r.to);
        used.add(r.file + r.from);
      }
      if (STUDENT_DIRS.some((d) => rel.startsWith(d))) {
        code = toContainer(code);
        transformed.set(rel, code);
      }
      code = code
        .replaceAll("window.location.origin", JSON.stringify(FAKE_ORIGIN))
        .replaceAll("location.origin", JSON.stringify(FAKE_ORIGIN))
        .replaceAll("location.host", JSON.stringify(new URL(FAKE_ORIGIN).host));
      return { contents: code, loader: args.path.endsWith("x") ? "tsx" : "ts" };
    });
  },
};

const result = await esbuild.build({
  entryPoints: [path.join(here, "src/main.tsx")],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  target: ["es2020", "safari15"],
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [plugin],
  legalComments: "none",
  // 체험판은 실제 AI 를 부르지 않는다: 직접 만든 과제의 도움은 규칙 기반 체험 응답(mock)
  banner: { js: 'var process = { env: { NODE_ENV: "production", AI_PROVIDER: "mock" } };' },
  logLevel: "warning",
});
for (const k of Object.keys(swaps)) if (!used.has("swap:" + k)) throw new Error("대체되지 않음: " + k);
for (const r of replacements) if (!used.has(r.file + r.from)) throw new Error("치환이 적용되지 않음: " + r.file);
const js = result.outputFiles[0].text;
if (/node:crypto|@anthropic-ai|pglite|from"pg"/.test(js)) throw new Error("서버 전용 모듈이 묶였습니다");

// 4) Tailwind CSS
const tmp = mkdtempSync(path.join(tmpdir(), "wt-build-"));
const twDir = path.join(tmp, "tw");
mkdirSync(twDir);
for (const [rel, code] of transformed) writeFileSync(path.join(twDir, rel.replaceAll("/", "__")), code);
const globals = readFileSync(path.join(root, "src/app/globals.css"), "utf8").replace(/^@import "pretendard[^\n]*\n/m, "");
const compiler = await compile(globals, { base: path.join(root, "src/app"), onDependency: () => undefined });
const scanner = new Scanner({
  sources: [
    { base: path.join(root, "src"), pattern: "**/*.{ts,tsx}", negated: false },
    { base: path.join(here, "src"), pattern: "**/*.{ts,tsx}", negated: false },
    { base: twDir, pattern: "*.{ts,tsx}", negated: false },
  ],
});
const css = optimize(compiler.build(scanner.scan()), { minify: true }).code;

// 5) Pretendard 글꼴 부분집합 내장
const chars = new Set();
for (const ch of js) chars.add(ch);
for (let i = 0x20; i < 0x7f; i++) chars.add(String.fromCharCode(i));
const ksx = new TextDecoder("euc-kr");
for (let hi = 0xb0; hi <= 0xc8; hi++) for (let lo = 0xa1; lo <= 0xfe; lo++) chars.add(ksx.decode(new Uint8Array([hi, lo])));
for (let c = 0x3131; c <= 0x318e; c++) chars.add(String.fromCharCode(c));
const textFile = path.join(tmp, "chars.txt");
writeFileSync(textFile, [...chars].filter((c) => c.codePointAt(0) >= 0x20).join(""));
const fontOut = path.join(tmp, "font.woff2");
execFileSync("pyftsubset", [
  path.join(root, "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2"),
  `--text-file=${textFile}`,
  `--output-file=${fontOut}`,
  "--flavor=woff2",
  "--layout-features=*",
]);
const font = readFileSync(fontOut).toString("base64");
const fontFace = `@font-face{font-family:"Pretendard Variable";font-weight:45 920;font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${font}) format("woff2-variations"),url(data:font/woff2;base64,${font}) format("woff2")}`;

// 6) HTML 하나로
const html = `<!DOCTYPE html>
<html lang="ko" class="h-full antialiased">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#16202e">
<title>쓰기 발자국 체험판 (가상 데이터)</title>
<!-- 쓰기 발자국(WriteTrail) 체험판. 서버·설치·가입·API 키 없이 동작한다. 학생과 기록은 모두 가상이며 실제 AI를 호출하지 않는다. -->
<style>${fontFace}${css}
[data-pane=student]{container-type:inline-size}
.wt-phone{transform:translateZ(0)}
</style>
</head>
<body class="min-h-full">
<div id="root"></div>
<noscript><p style="padding:24px;font-family:sans-serif">이 체험판은 JavaScript가 필요합니다.</p></noscript>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
const out = path.join(root, "standalone/WriteTrail-Demo.html");
writeFileSync(out, html);
console.log(`완료: ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB; JS ${(js.length / 1024).toFixed(0)} KB, CSS ${(css.length / 1024).toFixed(0)} KB, 글꼴 ${(font.length / 1024).toFixed(0)} KB)`);
