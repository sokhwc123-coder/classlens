/** 클래스 이름 합치기 (서버·클라이언트 컴포넌트 공용) */
export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}
