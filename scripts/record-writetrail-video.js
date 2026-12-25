// 쓰기 발자국 3분 시연 영상 자동 녹화 (체험판 + 자막)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
// 사용: (저장소 루트에서) python3 -m http.server 8765 & 띄운 뒤 node scripts/record-writetrail-video.js
// 결과: .video-out/raw/*.webm (자막 없음) + .video-out/marks.json (자막 시각). 자막 입히기는 docs/competition/submission-checklist.md
const DIR = path.join(__dirname, '..', '.video-out');
fs.mkdirSync(DIR, { recursive: true });
const HTML = fs.readFileSync(path.join(__dirname, '..', 'standalone', 'WriteTrail-Demo.html'), 'utf8');
const fi = HTML.indexOf('@font-face{font-family:"Pretendard Variable"');
const FONT = HTML.slice(fi, HTML.indexOf('}', fi) + 1);
const W = 1536, H = 864;
const URL = 'http://localhost:8765/standalone/WriteTrail-Demo.html';
const marks = []; const caps = [];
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
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: path.join(DIR, 'raw'), size: { width: W, height: H } } });
  await ctx.addInitScript(overlay);
  const page = await ctx.newPage(); t0 = Date.now();
  const cap = async (t) => { caps.push([(Date.now() - t0) / 1000, t]); await page.evaluate(() => window.__pulse && window.__pulse()); };
  const tag = async () => {};
  const wait = (ms) => page.waitForTimeout(ms);
  const move = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
    await wait(250);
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
<p>교사 10명 중 7명 "AI 시대 수행평가는 사실상 불가능" <span class="src">다음뉴스 2026.4</span></p>
<p>AI 탐지기는 비원어민 TOEFL 에세이의 61%를 AI 글로 오판 <span class="src">Liang 외, 2023</span></p>`));
  await page.evaluate(overlay);
  mark('intro');
  await cap('규정상 AI가 쓴 글은 평가에 반영할 수 없습니다');
  await wait(6000);
  await cap('하지만 다 쓴 글만 봐서는 누가 썼는지 모릅니다');
  await wait(5000);

  await page.evaluate(overlay);
  mark('detector');
  await cap('탐지기는 영어가 서툰 학생의 글도 AI로 오판합니다');
  await wait(5000);
  await cap('의심보다 필요한 건, 직접 썼다는 근거입니다');
  await wait(4000);

  // ── 0:33 도구 소개
  await page.goto(URL);
  await wait(1200);
  mark('tool');
  await cap('쓰기 발자국은 쓰고 고친 과정을 기록합니다');
  await wait(6000);
  await cap('아래 학생 24명은 시연용 가상 학급입니다');
  await click(page.getByRole('button', { name: '가상 학급으로 시작' }));
  const t = page.locator('[data-pane=teacher]');
  await click(t.getByRole('button', { name: /가상 학급 열기/ }));
  await tag(true);
  await wait(4500);

  // ── 학생이 되어 쓰기 (나란히 보기)
  mark('student');
  await cap('학생은 가입 없이 별명으로 들어옵니다');
  await click(t.getByText('직접 학생으로 써 보기'));
  const s = page.locator('[data-pane=student]');
  await wait(800);
  const nick = s.getByLabel(/번호|별명/).first();
  await click(nick);
  await nick.pressSequentially('하늘', { delay: 120 });
  await click(s.getByRole('button', { name: /참여/ }));
  await wait(1500);
  await move(s.getByText('이번 평가는 AI 없이 써요').first());
  await wait(2500);
  await click(s.getByRole('button', { name: /시작할게요/ }));
  await cap('구상, 초안, 고쳐쓰기, 점검 순서로 씁니다');
  const ta = () => s.locator('textarea').first();
  await click(ta());
  await ta().pressSequentially('제안: 매점 대신 조용한 자습실. 이유: 쉬는 시간에 공부할 곳이 없음', { delay: 35 });
  await wait(1500);
  await click(s.getByRole('button', { name: /다음 단계/ }).first());
  await wait(800);
  await click(ta());
  await ta().pressSequentially('Dear Principal, I want to suggest a quiet study room. Many students has no place to study during break time.', { delay: 28 });
  await cap('붙여넣기는 막히고, 시도한 기록이 남습니다');
  await ta().evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'Furthermore, establishing a dedicated study space would significantly enhance academic performance.');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await wait(600);
  const notice = s.getByText(/붙여넣기를 쓰지 않아요/).first();
  if (await notice.count()) await move(notice);
  await wait(3500);
  await click(s.getByRole('button', { name: /다음 단계/ }).first());
  await wait(800);
  await cap('스스로 고친 문장도 그대로 남습니다');
  await click(ta());
  await page.keyboard.press('End');
  await ta().pressSequentially(' It will help us. Thank you. Sincerely, Haneul', { delay: 30 });
  await wait(1200);
  await click(s.getByRole('button', { name: /다음 단계/ }).first());
  await wait(800);
  const refl = s.getByRole('textbox').last();
  await click(refl);
  await refl.pressSequentially('맺음말을 내가 덧붙였다.', { delay: 60 });
  await click(s.getByRole('button', { name: /^제출/ }).last());
  await wait(600);
  await click(s.getByRole('dialog').getByRole('button', { name: /제출/ }).last());
  await wait(1500);
  await move(s.getByTestId('my-process'));
  await cap('제출하면 학생도 자기 쓰기 과정을 봅니다');
  await snap('stud'); await wait(3500);

  // ── 교사: 확인할 지점이 있는 학생 (가상)
  mark('teacher');
  await click(page.getByRole('button', { name: '교사 화면', exact: true }));
  await wait(800);
  const back = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back.count()) { await click(back); await wait(1200); }
  await cap('교사 화면에서 학생별 진행 상황을 봅니다');
  await scrollTo(t, '학생별');
  await wait(1500);
  await click(t.getByText('확인 지점이 있는 학생').first());
  await wait(1500);
  await cap('쓰고 지우고 고친 과정을 재생합니다');
  const fast = t.getByRole('button', { name: '16×' });
  if (await fast.count()) await click(fast);
  await click(t.getByRole('button', { name: /재생/ }).first());
  await wait(6000);
  await scrollTo(t, '확인할 지점');
  await cap('AI 사용을 판정하지 않고, 확인할 곳만 보여 줍니다');
  await snap('check'); await wait(5500);
  await scrollTo(t, '구술 확인');
  await cap('궁금한 곳은 학생과 짧게 대화해 확인합니다');
  const qbtn = t.getByRole('button', { name: '질문 만들기' });
  if (await qbtn.count()) { await click(qbtn); }
  await wait(5000);

  // ── 내 글: 제출 후 피드백 → 학생에게
  mark('feedback');
  await click(page.getByRole('button', { name: '나란히 보기', exact: true }));
  await wait(800);
  const back2 = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back2.count()) { await click(back2); await wait(1200); }
  const row = t.locator('tr', { hasText: '하늘' });
  await row.scrollIntoViewIfNeeded();
  await click(row.getByRole('link').last());
  await wait(1200);
  await scrollTo(t, '제출 후 피드백');
  await cap('제출 뒤, 학생 글을 인용한 피드백 초안이 만들어집니다');
  const fb = t.getByTestId('feedback');
  await click(fb.getByRole('button', { name: '피드백 초안 만들기' }));
  await wait(2500);
  await cap('교사가 확인해 보내야 학생에게 갑니다 (체험판은 예시)');
  await wait(3500);
  await click(fb.getByRole('button', { name: /학생에게 보내기/ }));
  await wait(2500);
  const mine = s.getByTestId('my-feedback');
  await mine.getByText('Many students has', { exact: false }).first().waitFor({ timeout: 20000 }).catch(() => console.log('FEEDBACK NOT ARRIVED'));
  await mine.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => {});
  await wait(900);
  if (await mine.count()) await move(mine);
  await cap('학생 화면에 선생님 피드백이 도착합니다');
  await snap('fb'); await wait(5000);

  // ── 학급 요약
  mark('summary');
  await click(page.getByRole('button', { name: '교사 화면', exact: true }));
  await wait(600);
  const back3 = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back3.count()) { await click(back3); await wait(1200); }
  await click(t.getByRole('tab', { name: '학급 요약' }));
  await wait(1200);
  await cap('학급 요약으로 다음 수업에서 다룰 부분을 정합니다');
  await scrollTo(t, '다시 볼 곳');
  await snap('sum'); await wait(6500);
  await tag(false);

  // ── 마무리
  await page.setContent(slide(`<h1>쓰기 발자국</h1>
<p>쓰는 동안 AI 없이, 과정은 기록으로. 판단과 점수는 교사가.</p>
<p class="src">체험판 sokhwc123-coder.github.io/classlens/writetrail<br>영상 속 학생과 기록은 모두 가상 데이터입니다.</p>`));
  await page.evaluate(overlay);
  mark('outro');
  await cap('학생은 혼자 쓰고, 교사는 근거로 판단합니다');
  await wait(9000);
  mark('end');
  const vpath = await page.video().path();
  await ctx.close();
  await browser.close();
  fs.writeFileSync(path.join(DIR, 'marks.json'), JSON.stringify({ video: vpath, marks, caps, end: (Date.now() - t0) / 1000 }, null, 1));
  console.log(vpath, marks);
})().catch((e) => { console.error(e); process.exit(1); });
