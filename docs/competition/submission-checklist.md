# 제출 체크리스트 (쓰기 발자국 · 신청 마감 12/30)

## 제출물 3가지
| 제출물 | 상태 | 파일·링크 |
|---|---|---|
| 결과물 링크 | 준비됨 | https://sokhwc123-coder.github.io/classlens/writetrail/ (로그아웃 창에서 열리는지 한 번 확인) |
| 시연 영상 (3분 이내) | 자막 영상 완성, 2:33 | `submission/WriteTrail-시연영상.mp4` (저장소에는 올리지 않음). 대본: Claude 문서 "쓰기 발자국 3분 시연 영상 대본" |
| 수업 적용 설계서 | 초안 | `submission/쓰기 발자국 수업 적용 설계서 (초안).docx` / `.pdf`. 원본: Claude 문서 "쓰기 발자국 수업 적용 설계서 (초안)" |

## 사용자가 할 일
1. 설계서의 성취기준 코드·문구를 NCIC 원문(교육부 고시 제2022-33호 [별책14])과 대조해 고치기. 정책 보도 문구도 원문 확인.
2. 설계서 맨 위 이름·소속 확인. 대회 공식 양식이 있으면 내용을 그 양식으로 옮기기.
3. 영상 보기. 목소리를 넣고 싶으면 Clipchamp/iMovie에서 영상 위에 녹음(자막 문장을 그대로 읽으면 됨). 자막만으로도 이해되게 만들었음.
4. 영상을 YouTube '일부 공개' 또는 Google Drive '링크가 있는 모든 사용자'로 올리고 로그아웃 창에서 열리는지 확인.
5. 대회 신청서 제출(본인만 가능). 1인 복수 출품 가능 여부를 공고문에서 확인.

## 영상 다시 만들기 (화면이 바뀌었을 때)
```
python3 -m http.server 8765 &
node scripts/record-writetrail-video.js
ffmpeg -i .video-out/raw/*.webm -vf "scale=1920:1080:flags=lanczos,fps=30" -c:v libx264 -crf 20 -pix_fmt yuv420p submission/WriteTrail-시연영상.mp4
```
영상 속 학급·기록·피드백은 모두 가상(체험판, 실제 AI 호출 없음)이며 자막과 보라색 표시로 밝힌다.
