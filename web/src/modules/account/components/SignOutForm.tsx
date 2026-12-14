import type { ReactNode } from "react";
import type { Locale } from "@/shared/i18n";

/** Signing out is a POST, so a link on another site cannot sign anyone out. */
export function SignOutForm({ locale, children, className }: { locale: Locale; children: ReactNode; className?: string }) {
  return (
    <form action="/api/auth/logout" method="post" className={className}>
      <input type="hidden" name="lang" value={locale} />
      {children}
    </form>
  );
}
