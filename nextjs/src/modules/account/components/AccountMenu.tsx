"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { dashboardPath, loginPath } from "../lib/login-links";
import { useSession } from "../lib/use-session";
import { SignOutForm } from "./SignOutForm";

interface AccountMenuProps {
  copy: Pick<Dictionary["account"], "signIn" | "signOut" | "dashboard" | "menu">;
  locale: Locale;
}

/** The header's last control: "Sign in", or the GitHub picture with a menu once signed in. */
export function AccountMenu({ copy, locale }: AccountMenuProps) {
  const session = useSession();
  const pathname = usePathname();

  // Keeps its place while the session loads, so the header does not jump.
  if (session.kind === "loading") return <span aria-hidden className="ms-1 size-8" />;

  if (session.kind === "signed-out") {
    const back = pathname.endsWith("/login") ? undefined : pathname;
    return (
      <Link
        href={loginPath(locale, back)}
        className="ms-1 rounded-md border border-line px-3 py-1.5 text-sm font-medium whitespace-nowrap hover:border-litmus hover:bg-band"
      >
        {copy.signIn}
      </Link>
    );
  }

  const { user } = session;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={copy.menu.replace("{login}", user.login)}
        className="ms-1 rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Avatar className="size-8 border border-line">
          <AvatarImage src={`${user.avatarUrl}${user.avatarUrl.includes("?") ? "&" : "?"}s=64`} alt="" />
          <AvatarFallback className="text-xs">{user.login.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel className="font-normal">
          <span className="block font-semibold">{user.name ?? user.login}</span>
          <span className="block text-muted-foreground">@{user.login}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={dashboardPath(locale)}>{copy.dashboard}</Link>
        </DropdownMenuItem>
        <SignOutForm locale={locale}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">{copy.signOut}</button>
          </DropdownMenuItem>
        </SignOutForm>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
