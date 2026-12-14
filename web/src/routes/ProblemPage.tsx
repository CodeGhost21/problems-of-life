import { useParams } from "react-router";
import { getProblem, getUpcomingProblem, ProblemDetail, UpcomingDetail } from "@/modules/problems";
import { useDictionary, useLocale } from "@/shared/i18n";
import { NotFoundView } from "@/shared/layout/NotFoundView";
import { usePageMeta } from "@/shared/seo/usePageMeta";

// Both kinds of problem live on this route: the ones that can be answered, and the ones still being
// stated. A reader meets them in one list, so one link shape serves both. The page itself never
// confuses them: an unanswerable problem says so, and shows no statement and no problem file.
export default function ProblemPage() {
  const { id = "" } = useParams<{ id: string }>();
  const dict = useDictionary();
  const locale = useLocale();
  const problem = getProblem(id);
  const stated = problem ? undefined : getUpcomingProblem(id);

  const found = problem
    ? { title: problem.title, description: problem.proves }
    : stated
      ? { title: stated.title, description: stated.summary }
      : { title: dict.notFound.title, description: dict.notFound.lede };
  usePageMeta({ ...found, path: `/${locale}/problems/${id}`, siteName: dict.meta.title });

  if (problem) return <ProblemDetail problem={problem} dict={dict} locale={locale} />;
  if (stated) return <UpcomingDetail problem={stated} dict={dict} locale={locale} />;
  return <NotFoundView copy={dict.notFound} locale={locale} />;
}
