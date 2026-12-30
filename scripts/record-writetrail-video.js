// 쓰기 발자국 3분 시연 영상 자동 녹화 (체험판 + 자막)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
// 사용: (저장소 루트에서) python3 -m http.server 8765 & 띄운 뒤 node scripts/record-writetrail-video.js
// 구간 길이: scripts/writetrail-video/durations.json (내레이션 문단별 초). 결과: .video-out/raw4/*.webm, .video-out/marks4.json
const DIR = path.join(__dirname, '..', '.video-out');
fs.mkdirSync(DIR, { recursive: true });
const HTML = fs.readFileSync(path.join(__dirname, '..', 'standalone', 'WriteTrail-Demo.html'), 'utf8');
const fi = HTML.indexOf('@font-face{font-family:"Pretendard Variable"');
const FONT = HTML.slice(fi, HTML.indexOf('}', fi) + 1);
const W = 1280, H = 720;
const URL = 'http://localhost:8765/standalone/WriteTrail-Demo.html';
const marks = []; const caps = [];
const DUR = JSON.parse(fs.readFileSync(process.env.DUR || path.join(__dirname, 'writetrail-video', 'durations.json'), 'utf8')).durations;
let segEnd = 0, segI = -1; const segs = [];
let t0 = 0;
const mark = (n) => { marks.push([n, ((Date.now() - t0) / 1000).toFixed(1)]); };
const snap = async () => {};

// 커서만 표시 (자막은 나중에 ffmpeg로 입힘)
const overlay = () => {
  const make = () => {
    if (document.getElementById('__cur')) return;
    const k = document.createElement('div'); k.id = '__cur';
    k.style.cssText = 'position:fixed;left:-50px;top:-50px;width:18px;height:26px;z-index:2147483647;pointer-events:none';
    k.innerHTML = '<svg width="18" height="26" viewBox="0 0 18 26"><path d="M1 1L1 20L6 15L10 24L13 23L9 14L16 14Z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
    document.documentElement.appendChild(k);
    const mk = document.createElement('div'); mk.id = '__mk';
    mk.style.cssText = 'position:fixed;right:0;bottom:0;width:4px;height:4px;background:#000;z-index:2147483647;pointer-events:none';
    document.documentElement.appendChild(mk);
    window.__pulse = () => { mk.style.background = '#fff'; setTimeout(() => { mk.style.background = '#000'; }, 600); };
    addEventListener('mousemove', (e) => { k.style.left = e.clientX + 'px'; k.style.top = e.clientY + 'px'; }, true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', make); else make();
};

const slide = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${FONT}
body{margin:0;height:100vh;display:flex;flex-direction:column;justify-content:center;padding:0 160px;background:#fff;color:#111;font-family:"Pretendard Variable",sans-serif;word-break:keep-all}
h1{font-size:46px;line-height:1.35;margin:0 0 40px;font-weight:700}
p{font-size:26px;line-height:1.5;margin:0 0 18px}
.src{font-size:17px;color:#777}
</style></head><body>${body}</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: path.join(DIR, 'raw4'), size: { width: W, height: H } } });
  await ctx.addInitScript(overlay);
  const page = await ctx.newPage(); t0 = Date.now();
  const cap = async (t) => { caps.push([(Date.now() - t0) / 1000, t]); await page.evaluate(() => window.__pulse && window.__pulse()); };
  const tag = async () => {};
  const seg = async () => {
    if (segI >= 0) { const left = segEnd - Date.now(); if (left > 0) await page.waitForTimeout(left); else console.log('OVERRUN seg', segI + 1, (-left / 1000).toFixed(1)); }
    segI++; const now = Date.now(); segEnd = now + DUR[segI] * 1000; segs.push((now - t0) / 1000);
    await page.evaluate(() => window.__pulse && window.__pulse()).catch(() => {});
  };
  const wait = (ms) => page.waitForTimeout(ms);
  const move = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 35 });
    await wait(450);
  };
  const click = async (loc) => { await move(loc); await loc.click(); };
  const scrollTo = async (pane, text) => {
    await pane.evaluate((el, txt) => {
      const h = [...el.querySelectorAll('h2,h3')].find((x) => x.textContent.includes(txt));
      if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, text);
    await wait(900);
  };

  // ── 0:00 문제 제기
  await page.setContent(slide(`<h1>고1 영어 쓰기 수행평가,<br>이 글은 학생이 직접 썼을까?</h1>
<p>수행평가 과제를 AI로 대신 쓴 사례 <span class="src">다음뉴스 2026.1, 한국일보 2026.11</span></p>
<p>교사 10명 중 7명 "AI 시대 수행평가는 사실상 불가능" <span class="src">다음뉴스 2026.4</span></p>`));
  await page.evaluate(overlay);
  mark('intro');
  await seg(); // 1

  // ── 0:33 도구 소개
  await seg(); // 2
  await page.goto(URL);
  await page.evaluate(overlay).catch(() => {});
  mark('tool');
  await wait(9000);
  await move(page.getByRole('button', { name: '가상 학급으로 시작' }));
  await seg(); // 3
  await click(page.getByRole('button', { name: '가상 학급으로 시작' }));
  const t = page.locator('[data-pane=teacher]');
  await click(t.getByRole('button', { name: /가상 학급 열기/ }));
  await tag(true);
  await wait(1500);
  await scrollTo(t, '과제');

  // ── 학생이 되어 쓰기 (나란히 보기)
  mark('student');
  await seg(); // 4
  await click(t.getByText('직접 학생으로 써 보기'));
  const s = page.locator('[data-pane=student]');
  await wait(800);
  await click(page.getByRole('button', { name: '학생 화면', exact: true }));
  await wait(700);
  const nick = s.getByLabel(/번호|별명/).first();
  await click(nick);
  await nick.pressSequentially('하늘', { delay: 150 });
  await click(s.getByRole('button', { name: /참여/ }));
  await wait(1500);
  await move(s.getByText('이번 평가는 AI 없이 써요').first());
  await wait(1200);
  await click(s.getByRole('button', { name: /시작할게요/ }));
  const ta = () => s.locator('textarea').first();
  await click(ta());
  await ta().pressSequentially('제안: 매점 대신 조용한 자습실. 이유: 쉬는 시간에 공부할 곳이 없음', { delay: 45 });
  await wait(1500);
  await seg(); // 5
  await click(s.getByRole('button', { name: /다음 단계/ }).first());
  await wait(800);
  await click(ta());
  await ta().pressSequentially('Dear Principal, I want to suggest a quiet study room. Many students has no place to study during break time.', { delay: 45 });
  await ta().evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'Furthermore, establishing a dedicated study space would significantly enhance academic performance.');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await wait(600);
  const notice = s.getByText(/붙여넣기를 쓰지 않아요/).first();
  if (await notice.count()) await move(notice);
  await seg(); // 6
  await click(s.getByRole('button', { name: /다음 단계/ }).first());
  await wait(800);
  const chk = s.getByText(/체크리스트|점검표/).first();
  if (await chk.count()) { await move(chk); await wait(1500); }
  await click(ta());
  await page.keyboard.press('End');
  await ta().pressSequentially(' It will help us. Thank you. Sincerely, Haneul', { delay: 45 });
  await wait(1200);
  await click(s.getByRole('button', { name: /다음 단계/ }).first());
  await wait(800);
  const refl = s.getByRole('textbox').last();
  await click(refl);
  await refl.pressSequentially('맺음말을 내가 덧붙였다.', { delay: 65 });
  await click(s.getByRole('button', { name: /^제출/ }).last());
  await wait(600);
  await click(s.getByRole('dialog').getByRole('button', { name: /제출/ }).last());
  await wait(1500);
  await move(s.getByTestId('my-process'));

  // ── 교사: 확인할 지점이 있는 학생 (가상)
  mark('teacher');
  await seg(); // 7
  await click(page.getByRole('button', { name: '교사 화면', exact: true }));
  await wait(800);
  const back = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back.count()) { await click(back); await wait(1200); }
  await scrollTo(t, '학생별');
  await wait(1500);
  await click(t.getByText('확인 지점이 있는 학생').first());
  await wait(1500);
  await scrollTo(t, '과정 재생');
  const one = t.getByRole('button', { name: '1×' });
  if (await one.count()) await click(one);
  await click(t.getByRole('button', { name: /재생/ }).first());
  await page.mouse.move(W - 60, H - 60, { steps: 20 });
  await seg(); // 8
  await scrollTo(t, '확인할 지점');
  await wait(9000);
  await scrollTo(t, '구술 확인');
  const qbtn = t.getByRole('button', { name: '질문 만들기' });
  if (await qbtn.count()) { await click(qbtn); }

  // ── 내 글: 제출 후 피드백 → 학생에게
  mark('feedback');
  await seg(); // 9
  await click(page.getByRole('button', { name: '나란히 보기', exact: true }));
  await wait(800);
  const back2 = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back2.count()) { await click(back2); await wait(1200); }
  const row = t.locator('tr', { hasText: '하늘' });
  await row.scrollIntoViewIfNeeded();
  await click(row.getByRole('link').last());
  await wait(1200);
  await scrollTo(t, '제출 후 피드백');
  const fb = t.getByTestId('feedback');
  await click(fb.getByRole('button', { name: '피드백 초안 만들기' }));
  await wait(Math.max(2500, segEnd - Date.now() - 12000));
  await click(fb.getByRole('button', { name: /학생에게 보내기/ }));
  await wait(2500);
  const mine = s.getByTestId('my-feedback');
  await mine.getByText('Many students has', { exact: false }).first().waitFor({ timeout: 20000 }).catch(() => console.log('FEEDBACK NOT ARRIVED'));
  await mine.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => {});
  await seg(); // 10
  await click(page.getByRole('button', { name: '학생 화면', exact: true }));
  await wait(900);
  await mine.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'start' })).catch(() => {});
  await wait(900);
  if (await mine.count()) await move(mine.getByText('Many students has').first());

  // ── 학급 요약
  mark('summary');
  await seg(); // 11
  await click(page.getByRole('button', { name: '교사 화면', exact: true }));
  await wait(600);
  const back3 = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back3.count()) { await click(back3); await wait(1200); }
  await click(t.getByRole('tab', { name: '학급 요약' }));
  await wait(1200);
  await scrollTo(t, '다시 볼 곳');

  await tag(false);

  // ── 마무리
  await seg(); // 12
  await page.setContent(slide(`<h1>쓰기 발자국</h1>
<p>쓰는 동안 AI 없이, 과정은 기록으로. 판단과 점수는 교사가.</p>
<p class="src">체험판 sokhwc123-coder.github.io/classlens/writetrail<br>영상 속 학생과 기록은 모두 가상 데이터입니다.</p>`));
  await page.evaluate(overlay);
  mark('outro');
  await wait(DUR[11] * 1000 + 1500);
  mark('end');
  const vpath = await page.video().path();
  await ctx.close();
  await browser.close();
  fs.writeFileSync(path.join(DIR, 'marks4.json'), JSON.stringify({ video: vpath, marks, segs, end: (Date.now() - t0) / 1000 }, null, 1));
  console.log(vpath, marks);
})().catch((e) => { console.error(e); process.exit(1); });
