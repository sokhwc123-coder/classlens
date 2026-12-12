// 서버 없이 동작하는 화면 전환기. 교사·학생·프로젝터 화면(pane)마다 독립된 주소를 가진다.
import { createContext, useContext } from "react";

export interface Nav {
  pane: string;
  path: string; // 예: /teacher/lessons/abc?tour=1
  push: (p: string) => void;
  replace: (p: string) => void;
  back: () => void;
}

export const RouterCtx = createContext<Nav>({
  pane: "none",
  path: "/",
  push: () => undefined,
  replace: () => undefined,
  back: () => undefined,
});

export const useNav = () => useContext(RouterCtx);

export const pathname = (p: string) => p.split("?")[0]!.split("#")[0]!;
export const search = (p: string) => (p.includes("?") ? p.split("?")[1]!.split("#")[0]! : "");
