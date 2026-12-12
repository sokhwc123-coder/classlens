import type { AnchorHTMLAttributes, ReactNode } from "react";
import { useNav } from "../router";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; children?: ReactNode; prefetch?: boolean; replace?: boolean; scroll?: boolean };

export default function Link({ href, children, onClick, prefetch: _p, replace, scroll: _s, ...rest }: Props) {
  const nav = useNav();
  return (
    <a
      {...rest}
      href={"#" + href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        if (replace) nav.replace(href);
        else nav.push(href);
      }}
    >
      {children}
    </a>
  );
}
