import { Navigate, useLocation, useParams, useSearchParams } from "react-router";
import { loginPath } from "@/modules/account";
import { BountyPanel, BountyThanks } from "@/modules/bounties";
import { isCommunityId } from "@/modules/community";
import { getProblem, getUpcomingProblem, ProblemDetail, UpcomingDetail } from "@/modules/problems";
import { ProblemVote } from "@/modules/ranking";
import { useDictionary, useLocale } from "@/shared/i18n";
import { NotFoundView } from "@/shared/layout/NotFoundView";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

// Both kinds of problem live on this route: the ones that can be answered, and the ones still being
// stated. A reader meets them in one list, so one link shape serves both. The page itself never
// confuses them: an unanswerable problem says so, and shows no statement and no problem file.
// Community problems have their own page; Stripe sends bounty funders back here, so pass them on.
export default function ProblemPage() {
  const { id = "" } = useParams<{ id: string }>();
  const dict = useDictionary();
  const locale = useLocale();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const problem = getProblem(id);
  const stated = problem ? undefined : getUpcomingProblem(id);

  const found = problem
    ? { title: problem.title, description: problem.proves }
    : stated
      ? { title: stated.title, description: stated.summary }
      : { title: dict.notFound.title, description: dict.notFound.lede };
  usePageMeta({ ...found, path: localePath(locale, `/problems/${id}`), siteName: dict.meta.title });

  if (!problem && isCommunityId(id)) return <Navigate to={localePath(locale, `/community/${id}${search}`)} replace />;
  const loginHref = loginPath(locale, pathname);
  if (problem) {
    return (
      <ProblemDetail
        problem={problem}
        dict={dict}
        locale={locale}
        loginHref={loginHref}
        vote={<ProblemVote id={problem.id} copy={dict.votes} loginHref={loginHref} />}
        bounty={<BountyPanel problemId={problem.id} locale={locale} copy={dict.bounties} legal={dict.legal} loginHref={loginHref} termsHref={localePath(locale, "/terms")} />}
        banner={params.get("bounty") === "thanks" ? <BountyThanks text={dict.bounties.thanks} /> : null}
      />
    );
  }
  if (stated) return <UpcomingDetail problem={stated} dict={dict} locale={locale} />;
  return <NotFoundView copy={dict.notFound} locale={locale} />;
}
