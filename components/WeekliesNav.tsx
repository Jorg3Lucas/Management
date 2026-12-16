"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutWeekliesAction } from "@/app/weeklies/actions";

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/weeklies") return pathname === "/weeklies";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function WeekliesNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  const linkProps = (href: string) => {
    const active = isActivePath(pathname, href);
    return {
      href,
      className: `weeklies-nav-link${active ? " active" : ""}`,
      "aria-current": active ? ("page" as const) : undefined,
    };
  };

  return (
    <nav className="weeklies-nav" aria-label="Navigation">
      <Link {...linkProps("/weeklies")}>Checklist</Link>
      {isAdmin ? <Link {...linkProps("/weeklies/users")}>Accounts</Link> : null}
      <Link {...linkProps("/weeklies/account")}>My account</Link>
      <form action={logoutWeekliesAction}>
        <button className="weeklies-nav-link weeklies-logout" type="submit">
          Log out
        </button>
      </form>
    </nav>
  );
}
