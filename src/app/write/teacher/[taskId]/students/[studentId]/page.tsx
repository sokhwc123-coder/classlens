"use client";
import { use } from "react";
import { Loading, NoAccess, useTaskKey } from "@/components/write/teacher/common";
import { StudentReportView } from "@/components/write/teacher/report/StudentReportView";

export default function StudentReportPage({ params }: { params: Promise<{ taskId: string; studentId: string }> }) {
  const { taskId, studentId } = use(params);
  const key = useTaskKey(taskId);
  if (key === undefined) return <Loading />;
  if (key === null) return <NoAccess />;
  return <StudentReportView key={studentId} taskId={taskId} studentId={studentId} teacherKey={key} />;
}
