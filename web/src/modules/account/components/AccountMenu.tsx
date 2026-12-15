import { Link } from "react-router";
import { useLocation } from "react-router";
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
  Skeleton,
} from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { dashboardPath, loginPath } from "../lib/login-links";
import { useSession } from "../lib/use-session";
import { SignOutForm } from "./SignOutForm";
import { localePath } from "@/shared/i18n";

interface AccountMenuProps {
  copy: Pick<Dictionary["account"], "signIn" | "signOut" | "dashboard" | "profile" | "wallet" | "menu">;
  locale: Locale;
}

/** The header's last control: "Sign in", or the GitHub picture with a menu once signed in. */
export function AccountMenu({ copy, locale }: AccountMenuProps) {
  const session = useSession();
  const { pathname } = useLocation();

  // Keeps its place while the session loads, so the header does not jump.
  if (session.kind === "loading") return <Skeleton inline className="ms-1 size-8 rounded-full" />;

  if (session.kind === "signed-out") {
    const back = pathname.endsWith("/login") ? undefined : pathname;
    return (
      <Link
        to={loginPath(locale, back)}
        className="ms-1 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-primary-foreground hover:bg-primary/85"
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
          <Link to={dashboardPath(locale)}>{copy.dashboard}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={localePath(locale, `/u/${encodeURIComponent(user.login)}`)}>{copy.profile}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={localePath(locale, "/wallet")}>{copy.wallet}</Link>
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
