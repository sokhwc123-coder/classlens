// 독립 실행형 데모 빌드: 실제 화면 코드(src/)를 그대로 묶고, 서버 대신 브라우저 안의 가상 서버를 넣어 HTML 파일 하나로 만든다.
// 실행: node standalone/build.mjs  →  standalone/ClassLens-Demo.html
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const require = createRequire(path.join(root, "package.json"));
const esbuild = require("esbuild");
const { compile, optimize } = require("@tailwindcss/node");
const { Scanner } = require("@tailwindcss/oxide");

// 1) 실제 서비스 코드에 대한 빌드 시점 치환 (원본 파일은 바꾸지 않는다)
const FAKE_ORIGIN = "https://classlens.example";
const replacements = [
  { file: "src/components/dashboard/DemoGuide.tsx", from: "휴대폰으로 <b>{location.host}/join</b>에 접속해 코드", to: "위쪽 <b>학생 화면</b> 탭에서 코드" },
  { file: "src/components/dashboard/ReassessModal.tsx", from: 'window.scrollTo({ top: 0, behavior: "smooth" })', to: "window.__clTeacherScroll()" },
];
const used = new Set();
const transformPlugin = {
  name: "classlens-standalone",
  setup(b) {
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: path.join(here, "src/shims/next-link.tsx") }));
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: path.join(here, "src/shims/next-navigation.ts") }));
    b.onResolve({ filter: /^server-only$/ }, () => ({ path: path.join(here, "src/shims/server-only.ts") }));
    b.onResolve({ filter: /^@\// }, async (args) => {
      const r = await b.resolve("./" + args.path.slice(2), { resolveDir: path.join(root, "src"), kind: args.kind });
      return r;
    });
    b.onLoad({ filter: /[\\/]src[\\/].*\.(ts|tsx)$/ }, (args) => {
      if (args.path.startsWith(here)) return undefined;
      let code = readFileSync(args.path, "utf8");
      const rel = path.relative(root, args.path).split(path.sep).join("/");
      for (const r of replacements) {
        if (r.file !== rel) continue;
        if (!code.includes(r.from)) throw new Error(`치환 대상을 찾지 못함: ${rel}: ${r.from}`);
        code = code.replace(r.from, r.to);
        used.add(r.file + r.from);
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
  plugins: [transformPlugin],
  legalComments: "none",
  // analyze.ts 등이 읽는 process.env 를 브라우저에서도 안전하게 (값이 없으면 기본값 사용)
  banner: { js: 'var process = globalThis.process || { env: { NODE_ENV: "production" } };' },
  logLevel: "warning",
});
for (const r of replacements) if (!used.has(r.file + r.from)) throw new Error("치환이 적용되지 않음: " + r.file);
const js = result.outputFiles[0].text;

// 2) Tailwind CSS: 실제 서비스와 같은 디자인 토큰(globals.css) + 사용된 클래스만
const globals = readFileSync(path.join(root, "src/app/globals.css"), "utf8").replace(/^@import "pretendard[^\n]*\n/m, "");
const compiler = await compile(globals, { base: path.join(root, "src/app"), onDependency: () => undefined });
const scanner = new Scanner({
  sources: [
    { base: path.join(root, "src"), pattern: "**/*.{ts,tsx}", negated: false },
    { base: path.join(here, "src"), pattern: "**/*.{ts,tsx}", negated: false },
  ],
});
const css = optimize(compiler.build(scanner.scan()), { minify: true }).code;

// 3) Pretendard 글꼴: 화면에 쓰인 글자 + 자주 쓰는 한글 2,350자만 담아 내장 (인터넷 없이도 같은 글꼴)
const chars = new Set();
for (const ch of js) chars.add(ch);
for (let i = 0x20; i < 0x7f; i++) chars.add(String.fromCharCode(i));
const ksx = new TextDecoder("euc-kr");
for (let hi = 0xb0; hi <= 0xc8; hi++) for (let lo = 0xa1; lo <= 0xfe; lo++) chars.add(ksx.decode(new Uint8Array([hi, lo])));
for (let c = 0x3131; c <= 0x318e; c++) chars.add(String.fromCharCode(c)); // 한글 자모
const tmp = mkdtempSync(path.join(tmpdir(), "cl-font-"));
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

// 4) HTML 하나로 합치기
const html = `<!DOCTYPE html>
<html lang="ko" class="h-full antialiased">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#2f5bd3">
<title>ClassLens 인터랙티브 데모 (가상 데이터)</title>
<!-- ClassLens 독립 실행형 데모. 서버·설치·가입·API 키 없이 동작한다. 학생·분석 데이터는 모두 가상이며 실제 AI를 호출하지 않는다. -->
<style>${fontFace}${css}</style>
</head>
<body class="min-h-full">
<div id="root"></div>
<noscript><p style="padding:24px;font-family:sans-serif">이 데모는 JavaScript가 필요합니다. 브라우저에서 JavaScript를 켜 주세요.</p></noscript>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
const out = path.join(here, "ClassLens-Demo.html");
writeFileSync(out, html);
console.log(`완료: ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB; JS ${(js.length / 1024).toFixed(0)} KB, CSS ${(css.length / 1024).toFixed(0)} KB, 글꼴 ${(font.length / 1024).toFixed(0)} KB)`);
