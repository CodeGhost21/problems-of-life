import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader, type HeaderSlots } from "./SiteHeader";

/**
 * The page frame: header, the title sponsor's line, the page, the sponsor strip, footer, in a 1080px
 * column. Needs a LocaleProvider above it. The header's search and account controls, the title line
 * and the sponsor strip come from the route (shared/ never imports a module).
 */
export function SiteFrame({ children, sponsors, presenter, ...slots }: HeaderSlots & { sponsors?: ReactNode; presenter?: ReactNode; children: ReactNode }) {
  return (
    <>
      <SiteHeader {...slots} />
      {presenter}
      <main className="mx-auto w-full max-w-site flex-1 px-5 sm:px-8">{children}</main>
      <SiteFooter top={sponsors} />
    </>
  );
}
