import { useLocation, useParams, useSearchParams } from "react-router";
import { loginPath } from "@/modules/account";
import { BountyThanks } from "@/modules/bounties";
import { ProposedProblemView } from "@/modules/proposals";
import { useDictionary, useLocale } from "@/shared/i18n";
import { NotFoundView } from "@/shared/layout/NotFoundView";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function ProposedProblemPage() {
  const { id = "" } = useParams<{ id: string }>();
  const dict = useDictionary();
  const locale = useLocale();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  usePageMeta({ title: dict.proposed.badge, description: dict.proposed.note, path: localePath(locale, `/problems/proposed/${id}`), siteName: dict.meta.title });
  return (
    <>
      {params.get("bounty") === "thanks" && <BountyThanks text={dict.bounties.thanks} />}
      <ProposedProblemView
        id={id}
        dict={dict}
        locale={locale}
        loginHref={loginPath(locale, pathname)}
        missing={<NotFoundView copy={dict.notFound} locale={locale} />}
      />
    </>
  );
}
