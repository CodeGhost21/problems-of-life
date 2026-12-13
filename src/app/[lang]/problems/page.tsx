import type { Metadata, ResolvingMetadata } from "next";
import { Suspense } from "react";
import { getUpcomingProblems, ProblemBrowser, ProblemListSkeleton, UpcomingList } from "@/modules/problems";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { pageMetadata } from "@/shared/site";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return pageMetadata(parent, { title: dict.problems.title, description: dict.problems.lede, path: `/${locale}/problems` });
}

// The heading, the lede and the problems being stated prerender as a static shell. Only the list
// reads the URL, so only the list streams in at request time.
export default async function ProblemsPage({ searchParams }: PageProps<"/[lang]/problems">) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const upcoming = getUpcomingProblems();
  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl font-extrabold tracking-tight">{dict.problems.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{dict.problems.lede}</p>
      <div className="mt-10">
        <Suspense fallback={<ProblemListSkeleton />}>
          <ProblemBrowser searchParams={searchParams} dict={dict} locale={locale} />
        </Suspense>
      </div>
      {upcoming.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-3xl font-extrabold">{dict.problems.upcoming.title}</h2>
          <p className="mt-2 max-w-2xl text-muted">{dict.problems.upcoming.lede}</p>
          <div className="mt-8">
            <UpcomingList problems={upcoming} dict={dict} />
          </div>
        </section>
      )}
    </div>
  );
}
