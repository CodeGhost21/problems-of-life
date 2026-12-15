import { useMemo } from "react";
import { Navigate, useLocation, useParams, useSearchParams } from "react-router";
import { loginPath } from "@/modules/account";
import { BountyPanel, BountyThanks } from "@/modules/bounties";
import { isCommunityId } from "@/modules/community";
import {
  combineLoaded,
  Fetched,
  problemFromDetail,
  ProblemDetail,
  upcomingFromDetail,
  UpcomingDetail,
  useCatalog,
  useCatalogDetail,
  useCatalogSite,
} from "@/modules/problems";
import { ProblemVote } from "@/modules/ranking";
import { useDictionary, useLocale } from "@/shared/i18n";
import { NotFoundView } from "@/shared/layout/NotFoundView";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

// Both kinds of problem live on this route: the ones that can be answered, and the ones still being
// stated. A reader meets them in one list, so one link shape serves both. The page itself never
// confuses them: an unanswerable problem says so, and shows no statement and no problem file.
// Community problems have their own page; Stripe sends bounty funders back here, so pass them on.
// The problem comes from GET /api/catalog/{id}; the server also puts its title and description in the
// page's head tags, for link previews and crawlers, which do not run this code.
export default function ProblemPage() {
  const { id = "" } = useParams<{ id: string }>();
  const dict = useDictionary();
  const locale = useLocale();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const community = isCommunityId(id);
  const [detail, reloadDetail] = useCatalogDetail(community ? null : id);
  const [site, reloadSite] = useCatalogSite();
  const [catalog, reloadCatalog] = useCatalog();
  const state = useMemo(() => combineLoaded(detail, site), [detail, site]);
  const reload = () => (reloadDetail(), reloadSite(), reloadCatalog());

  const found =
    detail.kind === "ready"
      ? { title: detail.data.title, description: detail.data.kind === "stated" ? detail.data.summary : (detail.data.proves ?? detail.data.summary) }
      : detail.kind === "error" && detail.error.kind === "http" && detail.error.status === 404
        ? { title: dict.notFound.title, description: dict.notFound.lede }
        : { title: dict.meta.title, description: dict.meta.description };
  usePageMeta({ ...found, path: localePath(locale, `/problems/${id}`), siteName: dict.meta.title });

  if (community) return <Navigate to={localePath(locale, `/community/${id}${search}`)} replace />;
  if (detail.kind === "error" && detail.error.kind === "http" && detail.error.status === 404) {
    return <NotFoundView copy={dict.notFound} locale={locale} />;
  }
  const loginHref = loginPath(locale, pathname + search);
  return (
    <Fetched state={state} reload={reload} copy={dict.problems.load} rows={6} className="pt-8">
        {([d, { totumVersion }]) => {
          if (d.kind === "stated") return <UpcomingDetail problem={upcomingFromDetail(d)} dict={dict} locale={locale} />;
          const problem = problemFromDetail(d);
          return (
            <ProblemDetail
              key={problem.id}
              problem={problem}
              others={catalog.kind === "ready" ? catalog.data.listed : []}
              totumVersion={totumVersion}
              dict={dict}
              locale={locale}
              loginHref={loginHref}
              vote={<ProblemVote id={problem.id} copy={dict.votes} loginHref={loginHref} />}
              bounty={<BountyPanel problemId={problem.id} locale={locale} copy={dict.bounties} legal={dict.legal} loginHref={loginHref} termsHref={localePath(locale, "/terms")} />}
              banner={params.get("bounty") === "thanks" ? <BountyThanks text={dict.bounties.thanks} /> : null}
            />
          );
        }}
    </Fetched>
  );
}
