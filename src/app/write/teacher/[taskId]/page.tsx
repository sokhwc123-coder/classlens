"use client";
import { Suspense, use } from "react";
import { Loading, NoAccess, useTaskKey } from "@/components/write/teacher/common";
import { TaskDashboard } from "@/components/write/teacher/TaskDashboard";

/** 쓰기 과제 교사 화면. 관리 키는 이 기기에 저장된 것만 쓴다 (#k= 로 받으면 저장 후 주소창에서 지움). */
export default function WriteTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const key = useTaskKey(taskId);
  if (key === undefined) return <Loading />;
  if (key === null) return <NoAccess />;
  return (
    <Suspense fallback={<Loading />}>
      <TaskDashboard taskId={taskId} teacherKey={key} />
    </Suspense>
  );
}
