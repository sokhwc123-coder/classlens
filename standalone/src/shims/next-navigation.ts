import { useMemo } from "react";
import { pathname, search, useNav } from "../router";

export function useRouter() {
  const nav = useNav();
  return useMemo(
    () => ({ push: nav.push, replace: nav.replace, back: nav.back, forward: () => undefined, refresh: () => undefined, prefetch: () => undefined }),
    [nav],
  );
}
export function useSearchParams() {
  const { path } = useNav();
  const q = search(path);
  return useMemo(() => new URLSearchParams(q), [q]);
}
export function usePathname() {
  return pathname(useNav().path);
}
export function useParams() {
  return {};
}
export function notFound(): never {
  throw new Error("not found");
}
export function redirect(): never {
  throw new Error("redirect not supported");
}
