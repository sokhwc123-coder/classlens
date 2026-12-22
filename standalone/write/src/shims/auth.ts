// src/lib/auth.ts 대체: 쓰기 발자국 라우트가 쓰는 헤더 읽기만 (ClassLens DB 를 끌어오지 않도록)
export const teacherKeyOf = (req: Request) => req.headers.get("x-teacher-key");
export const participantTokenOf = (req: Request) => req.headers.get("x-participant-token");
