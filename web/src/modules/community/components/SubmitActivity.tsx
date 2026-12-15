import { Link } from "react-router";
import { Avatar, AvatarFallback, AvatarImage, Badge, Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/design-system";
import { localePath } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/config";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { ageOf, useSubmitActivity } from "../lib/top-submitters";
import { TopSubmitters } from "./TopSubmitters";

const avatarOf = (handle: string) => `https://github.com/${encodeURIComponent(handle)}.png?size=48`;
const statusStyle = {
  pending: "bg-litmus-soft text-litmus",
  approved: "bg-proved-soft text-proved",
  rejected: "bg-refuted-soft text-refuted",
} as const;

/** The top submitters, a divider, then the newest problems with who sent them, how long ago and where they are. */
export function SubmitActivity({ copy, locale }: { copy: Dictionary["submit"]; locale: Locale }) {
  const state = useSubmitActivity();
  if (state.kind === "loading") return <ActivityLoading label={copy.loading} />;
  if (state.kind !== "ready") return null;
  const { submitters, recent } = state.data;
  return (
    <>
      <div className="mt-4"><TopSubmitters copy={copy.board} locale={locale} rows={submitters} /></div>
      {recent.length > 0 && (
        <>
          <hr className="mt-8 border-line" />
          <section aria-labelledby="recent-problems" className="mt-6">
            <h2 id="recent-problems" className="font-display text-lg font-bold">{copy.recent.title}</h2>
            <Table className="mt-2 text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="ps-0">{copy.recent.problem}</TableHead>
                  <TableHead>{copy.recent.by}</TableHead>
                  <TableHead>{copy.recent.age}</TableHead>
                  <TableHead>{copy.recent.status}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="ps-0 whitespace-normal">
                      <Link to={localePath(locale, `/community/${p.id}`)} className="font-semibold hover:underline">{p.title}</Link>
                    </TableCell>
                    <TableCell>
                      <Link to={localePath(locale, `/u/${encodeURIComponent(p.author.handle)}`)} className="flex items-center gap-2 hover:underline">
                        <Avatar className="size-6">
                          <AvatarImage src={avatarOf(p.author.handle)} alt="" />
                          <AvatarFallback className="text-xs">{p.author.handle.slice(0, 1).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        {p.author.handle}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{ageOf(p.createdAt, locale)}</TableCell>
                    <TableCell className="whitespace-nowrap"><Badge variant="outline" className={`border-current/20 font-semibold ${statusStyle[p.status]}`}>{copy.recent.statuses[p.status]}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </>
      )}
    </>
  );
}

/** The two sections in outline while the list loads, the size of what replaces them. */
function ActivityLoading({ label }: { label: string }) {
  return (
    <div aria-busy>
      <p role="status" className="sr-only">{label}</p>
      <div className="mt-4 rounded-xl border border-line bg-surface px-4 py-3">
        <Skeleton className="h-4 w-44" />
        <div className="mt-3 flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-44 rounded-full" />)}
        </div>
      </div>
      <hr className="mt-8 border-line" />
      <div className="mt-6 space-y-3">
        <Skeleton className="h-5 w-48" />
        {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-9 w-full" />)}
      </div>
    </div>
  );
}
