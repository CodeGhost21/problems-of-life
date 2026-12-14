import type { Metadata, ResolvingMetadata } from "next";
import { Suspense } from "react";
import {
  getProblem,
  getProblems,
  getUpcomingProblem,
  getUpcomingProblems,
  ProblemDetail,
  ProblemSkeleton,
  UpcomingDetail,
} from "@/modules/problems";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { NotFoundView } from "@/shared/layout/NotFoundView";
import { pageMetadata } from "@/shared/site";

// Both kinds of problem live on this route: the ones that can be answered, and the ones still being
// stated. A reader meets them in one list, so one link shape serves both. The page itself never
// confuses them: an unanswerable problem says so, and shows no statement and no problem file.
export function generateStaticParams(): { id: string }[] {
  return [...getProblems(), ...getUpcomingProblems()].map(({ id }) => ({ id }));
}


export async function generateMetadata(
  { params }: PageProps<"/[lang]/problems/[id]">,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  const problem = getProblem(id);
  if (problem) {
    return pageMetadata(parent, { title: problem.title, description: problem.proves, path: `/${locale}/problems/${id}` });
  }
  const stated = getUpcomingProblem(id);
  if (!stated) return {};
  return pageMetadata(parent, { title: stated.title, description: stated.summary, path: `/${locale}/problems/${id}` });
}

// The frame stays in the shared prefetch; only the part that reads the URL streams in.
export default function ProblemPage({ params }: PageProps<"/[lang]/problems/[id]">) {
  return (
    <Suspense fallback={<ProblemSkeleton />}>
      <Problem params={params} />
    </Suspense>
  );
}

async function Problem({ params }: { params: PageProps<"/[lang]/problems/[id]">["params"] }) {
  const [{ id }, dict, locale] = await Promise.all([params, getDictionary(), getLocale()]);
  const problem = getProblem(id);
  if (problem) return <ProblemDetail problem={problem} dict={dict} locale={locale} />;

  const stated = getUpcomingProblem(id);
  // Not notFound(). This component is inside the <Suspense> boundary, so by the time an id turns out
  // to be unknown the shell has been sent, and Next leaves the slot empty instead of filling it with
  // the not-found page. Rendering that page here puts it where the reader can see it. The status is
  // still 200: a streamed response cannot take it back, which the Next docs say outright. A URL that
  // matches no route at all is a different matter, and app/global-not-found.tsx answers 404 for it.
  if (!stated) return <NotFoundView copy={dict.notFound} locale={locale} />;
  return <UpcomingDetail problem={stated} dict={dict} locale={locale} />;
}
