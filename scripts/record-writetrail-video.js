// 쓰기 발자국 3분 시연 영상 자동 녹화 (체험판 + 자막)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
// 사용: (저장소 루트에서) python3 -m http.server 8765 & 띄운 뒤 node scripts/record-writetrail-video.js
// 결과 webm 은 .video-out/raw 에, ffmpeg 로 mp4 변환 (docs/competition/submission-checklist.md 참고)
const DIR = path.join(__dirname, '..', '.video-out');
fs.mkdirSync(DIR, { recursive: true });
const HTML = fs.readFileSync(path.join(__dirname, '..', 'standalone', 'WriteTrail-Demo.html'), 'utf8');
const fi = HTML.indexOf('@font-face{font-family:"Pretendard Variable"');
const FONT = HTML.slice(fi, HTML.indexOf('}', fi) + 1);
const W = 1536, H = 864;
const URL = 'http://localhost:8765/standalone/WriteTrail-Demo.html';
const marks = [];
let t0 = 0;
const mark = (n) => { marks.push([n, ((Date.now() - t0) / 1000).toFixed(1)]); };
let PG; const snap = async (n) => PG && PG.screenshot({ path: path.join(DIR, 'chk_' + n + '.png') });

// 자막·커서·가상 표시 오버레이
const overlay = () => {
  const make = () => {
    if (document.getElementById('__cap')) return;
    const st = document.createElement('style');
    st.textContent = `#__cap{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:1180px;padding:12px 26px;border-radius:12px;background:rgba(15,23,42,.88);color:#fff;font:600 25px/1.45 "Pretendard Variable",sans-serif;text-align:center;z-index:2147483647;pointer-events:none;transition:opacity .25s;word-break:keep-all}
#__cap:empty{opacity:0}
#__cur{position:fixed;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(239,68,68,.35);border:2px solid rgba(239,68,68,.9);z-index:2147483647;pointer-events:none;left:-50px;top:-50px;transition:transform .12s}
#__cur.down{transform:scale(.7)}
#__tag{position:fixed;right:18px;bottom:28px;padding:6px 12px;border-radius:8px;background:#7c3aed;color:#fff;font:700 15px "Pretendard Variable",sans-serif;z-index:2147483646;pointer-events:none;display:none}`;
    document.documentElement.appendChild(st);
    const c = document.createElement('div'); c.id = '__cap'; document.documentElement.appendChild(c);
    const k = document.createElement('div'); k.id = '__cur'; document.documentElement.appendChild(k);
    const g = document.createElement('div'); g.id = '__tag'; g.textContent = '시연용 가상 학급'; document.documentElement.appendChild(g);
    addEventListener('mousemove', (e) => { k.style.left = e.clientX + 'px'; k.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => k.classList.add('down'), true);
    addEventListener('mouseup', () => k.classList.remove('down'), true);
    window.__cap = (t) => { c.textContent = t; };
    window.__tag = (on) => { g.style.display = on ? 'block' : 'none'; };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', make); else make();
};

const slide = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${FONT}
body{margin:0;height:100vh;display:flex;flex-direction:column;justify-content:center;padding:0 150px;background:#0f172a;color:#f8fafc;font-family:"Pretendard Variable",sans-serif;word-break:keep-all}
h1{font-size:54px;line-height:1.3;margin:0 0 36px;font-weight:800}
.q{font-size:30px;line-height:1.5;margin:14px 0;padding-left:22px;border-left:5px solid #2dd4bf;opacity:0;animation:in .6s forwards}
.q2{animation-delay:1.2s}.q3{animation-delay:2.4s}
.src{font-size:18px;color:#94a3b8;margin-top:6px}
.big{font-size:120px;font-weight:800;color:#fbbf24;line-height:1}
.k{display:inline-block;margin:10px 14px 10px 0;padding:12px 22px;border:2px solid #2dd4bf;border-radius:12px;font-size:28px;font-weight:700}
.brand{font-size:22px;color:#2dd4bf;font-weight:700;margin-bottom:18px}
@keyframes in{to{opacity:1}}
</style></head><body>${body}</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: path.join(DIR, 'raw'), size: { width: W, height: H } } });
  await ctx.addInitScript(overlay);
  const page = await ctx.newPage(); PG = page;
  const cap = async (t) => { await page.evaluate((x) => window.__cap && window.__cap(x), t); };
  const tag = async (on) => { await page.evaluate((x) => window.__tag && window.__tag(x), on); };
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

  t0 = Date.now();
  // ── 0:00 문제 제기
  await page.setContent(slide(`<div class="brand">고1 영어 쓰기 수행평가</div><h1>이 글, 학생이 직접 썼을까요?</h1>
<div class="q">수행평가 과제를 생성형 AI로 대신 써서 제출한 사례가 잇따라 드러났다<div class="src">다음뉴스 2026.1 · 한국일보 2026.11 보도</div></div>
<div class="q q2">중등교사 10명 중 7명 "AI 시대 수행평가는 사실상 불가능"<div class="src">다음뉴스 2026.4 보도</div></div>
<div class="q q3">2026 학생부 기재요령: AI 사용 정황이 있는 결과물은 평가·기록에 반영하지 않는다<div class="src">한국대학신문 보도</div></div>`));
  await page.evaluate(overlay);
  mark('intro');
  await cap('규정은 "AI 결과물은 평가에 반영하지 말라"고 합니다. 그런데 교사에게는 확인할 방법이 없습니다.');
  await wait(9000);
  await cap('다 쓴 글만 봐서는, 누가 썼는지 알 수 없습니다.');
  await wait(7000);

  await page.setContent(slide(`<h1>AI 탐지기는 답이 아닙니다</h1>
<div class="big">61%</div><div class="q" style="opacity:1;animation:none">비원어민이 쓴 TOEFL 에세이를 AI 탐지기가 "AI가 썼다"고 잘못 판정한 비율<div class="src">Liang 외(2023), Stanford HAI</div></div>`));
  await page.evaluate(overlay);
  mark('detector');
  await cap('탐지기는 영어가 서툰 학생의 글을 AI 글로 잘못 판정합니다. 고1 학생의 글이 바로 그런 글입니다.');
  await wait(7000);
  await cap('필요한 것은 의심이 아니라, 학생이 직접 썼다는 "근거"입니다.');
  await wait(5000);

  // ── 0:33 도구 소개
  await page.goto(URL);
  await wait(1200);
  mark('tool');
  await cap('쓰기 발자국: 수업 시간에 학교 기기로, AI 없이 쓰고, 쓰고 고친 과정이 자동으로 남습니다.');
  await wait(6000);
  await cap('설치·가입 없이 체험판에서 바로 써 볼 수 있습니다. 지금부터 학생 24명은 모두 시연용 가상 학급입니다.');
  await click(page.getByRole('button', { name: '가상 학급으로 시작' }));
  const t = page.locator('[data-pane=teacher]');
  await click(t.getByRole('button', { name: /가상 학급 열기/ }));
  await tag(true);
  await wait(4500);

  // ── 학생이 되어 쓰기 (나란히 보기)
  mark('student');
  await cap('학생은 가입 없이 별명으로 들어옵니다. 쓰기 전에 무엇이 기록되는지 먼저 읽습니다.');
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
  await cap('1 구상 → 2 초안 → 3 고쳐쓰기 → 4 점검·제출. 쓰는 동안 AI 도우미는 없습니다.');
  const ta = () => s.locator('textarea').first();
  await click(ta());
  await ta().pressSequentially('제안: 매점 대신 조용한 자습실. 이유: 쉬는 시간에 공부할 곳이 없음', { delay: 35 });
  await wait(1500);
  await click(s.getByRole('button', { name: /다음 단계/ }).first());
  await wait(800);
  await click(ta());
  await ta().pressSequentially('Dear Principal, I want to suggest a quiet study room. Many students has no place to study during break time.', { delay: 28 });
  await cap('다른 곳에서 복사한 글은 붙여 넣을 수 없고, 시도한 사실이 기록됩니다.');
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
  await cap('고쳐쓰기 단계에서 스스로 고친 문장도 그대로 남습니다.');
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
  await cap('제출하면 학생도 자기 쓰기 과정(쓴 시간, 고친 문장)을 봅니다.');
  await snap('stud'); await wait(3500);

  // ── 교사: 확인할 지점이 있는 학생 (가상)
  mark('teacher');
  await click(page.getByRole('button', { name: '교사 화면', exact: true }));
  await wait(800);
  const back = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back.count()) { await click(back); await wait(1200); }
  await cap('교사는 학생별 진행 상황을 봅니다. 확인할 지점이 있는 학생을 열어 보겠습니다.');
  await scrollTo(t, '학생별');
  await wait(1500);
  await click(t.getByText('확인 지점이 있는 학생').first());
  await wait(1500);
  await cap('쓰고, 지우고, 고친 과정을 그대로 재생합니다.');
  const fast = t.getByRole('button', { name: '16×' });
  if (await fast.count()) await click(fast);
  await click(t.getByRole('button', { name: /재생/ }).first());
  await wait(6000);
  await scrollTo(t, '확인할 지점');
  await cap('도구는 AI 사용 여부를 판정하지 않습니다. "확인할 지점"만 보여 줍니다.');
  await snap('check'); await wait(5500);
  await scrollTo(t, '구술 확인');
  await cap('궁금한 곳은 학생 자신의 문장으로 만든 질문으로, 1~2분 대화해 확인합니다.');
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
  await cap('AI는 제출이 끝난 뒤, 교사 쪽에서만 씁니다: 학생 글을 인용해 "다시 볼 곳"을 짚는 피드백 초안.');
  const fb = t.getByTestId('feedback');
  await click(fb.getByRole('button', { name: '피드백 초안 만들기' }));
  await wait(2500);
  await cap('교사가 확인하고 고친 뒤 보내야 학생에게 갑니다. (체험판 초안은 규칙 기반 예시이며 실제 AI가 아닙니다)');
  await wait(3500);
  await click(fb.getByRole('button', { name: /학생에게 보내기/ }));
  await wait(2500);
  const mine = s.getByTestId('my-feedback');
  await mine.getByText('Many students has', { exact: false }).first().waitFor({ timeout: 20000 }).catch(() => console.log('FEEDBACK NOT ARRIVED'));
  await mine.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => {});
  await wait(900);
  if (await mine.count()) await move(mine);
  await cap('학생 화면에 "선생님 피드백"이 나타납니다. 점수는 교사가 루브릭으로 매깁니다.');
  await snap('fb'); await wait(5000);

  // ── 학급 요약
  mark('summary');
  await click(page.getByRole('button', { name: '교사 화면', exact: true }));
  await wait(600);
  const back3 = t.getByRole('link', { name: /가상 학급\] 교장/ }).first();
  if (await back3.count()) { await click(back3); await wait(1200); }
  await click(t.getByRole('tab', { name: '학급 요약' }));
  await wait(1200);
  await cap('학급 요약에서 반 전체가 어디서 많이 다시 봐야 했는지 확인하고, 다음 수업에서 다시 가르칩니다.');
  await scrollTo(t, '다시 볼 곳');
  await snap('sum'); await wait(6500);
  await tag(false);

  // ── 마무리
  await page.setContent(slide(`<div class="brand">쓰기 발자국 WriteTrail</div><h1>AI를 의심하는 대신, 과정을 보이게</h1>
<div><span class="k">쓰는 동안 AI 없음</span><span class="k">AI는 점수를 매기지 않음</span><span class="k">교사 확인 후 피드백 전달</span></div>
<div><span class="k">가입·실명 없음</span><span class="k">이름은 AI에 보내지 않음</span><span class="k">교사가 삭제 가능</span></div>
<div class="src" style="margin-top:34px;font-size:20px">체험판: sokhwc123-coder.github.io/classlens/writetrail · 영상 속 학생과 기록은 모두 가상 데이터입니다</div>`));
  await page.evaluate(overlay);
  mark('outro');
  await cap('학생은 혼자 쓰고, 교사는 근거로 판단합니다. 쓰기 발자국입니다.');
  await wait(9000);
  mark('end');
  const vpath = await page.video().path();
  await ctx.close();
  await browser.close();
  fs.writeFileSync(path.join(DIR, 'marks.json'), JSON.stringify({ video: vpath, marks }, null, 1));
  console.log(vpath, marks);
})().catch((e) => { console.error(e); process.exit(1); });
