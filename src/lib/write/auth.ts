import "server-only";
import { participantTokenOf, teacherKeyOf } from "../auth";
import { requireWriteStudent, requireWriteTeacher } from "./repo";

export function writeTeacherAuth(req: Request, taskId: string) {
  return requireWriteTeacher(taskId, teacherKeyOf(req));
}
export function writeStudentAuth(req: Request) {
  return requireWriteStudent(participantTokenOf(req));
}
