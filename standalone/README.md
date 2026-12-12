# ClassLens 인터랙티브 데모 (단일 HTML)

`ClassLens-Demo.html` 하나만 더블클릭하면 브라우저에서 ClassLens 전체 흐름을 체험할 수 있다. 설치·회원가입·API 키·인터넷 연결이 필요 없다.

## 만드는 방법
```
node standalone/build.mjs     # → standalone/ClassLens-Demo.html
```
- 실제 앱의 페이지·컴포넌트(`src/`)를 **수정하지 않고** 그대로 묶는다 (esbuild).
- `next/link`, `next/navigation` 은 `standalone/src/shims/` 의 브라우저용 대체물로 바꾼다.
- `/api/*` 요청은 `standalone/src/mockServer.ts` (브라우저 안 가상 서버, localStorage 저장)가 처리한다. 검증(zod)·가드·데모 데이터·규칙 기반 분석기는 실제 코드를 재사용한다.
- Tailwind CSS 와 Pretendard 글꼴(한글 2,350자 부분집합)을 파일 안에 넣는다.
- 빌드 때 바뀌는 문구: 데모 안내의 "휴대폰으로 …/join 접속" → "위쪽 학생 화면 탭에서", 실제 주소 → `classlens.example`.

## 한계 (가상 데이터로 대체한 부분)
- **실제 AI 없음.** 데모 수업은 사전 작성된 분석(`precomputed`), 직접 만든 수업은 테스트용 키워드 규칙 분석(`mock`, 정확도 낮음, 화면에 경고 배너).
- 데이터는 **이 브라우저의 localStorage 에만** 저장. 다른 기기·실제 휴대폰은 참여할 수 없고 QR 은 가짜 주소(`classlens.example`)라 스캔해도 연결되지 않는다.
- 직접 조작하는 학생은 한 명, 나머지는 가상 학생.
- 보안 단순화: 키·토큰 평문 저장, 요청 수 제한 없음.
- 가상 데이터의 전후 변화는 학습 효과가 아니다.
- 화면 배치는 브라우저 창 폭 기준이라 데스크톱의 휴대폰 틀 안에서는 여백이 조금 넓게 보일 수 있다.
- 파일 크기 약 2 MB.
