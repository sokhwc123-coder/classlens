import "server-only";
import { requireParticipant, requireTeacher } from "./repo";

export const teacherKeyOf = (req: Request) => req.headers.get("x-teacher-key");
export const participantTokenOf = (req: Request) => req.headers.get("x-participant-token");

export function teacherAuth(req: Request, lessonId: string) {
  return requireTeacher(lessonId, teacherKeyOf(req));
}

export function studentAuth(req: Request) {
  return requireParticipant(participantTokenOf(req));
}
