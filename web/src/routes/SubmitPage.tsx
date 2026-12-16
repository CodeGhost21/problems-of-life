import { Bot, Coins, Target, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { loginPath, useSession } from "@/modules/account";
import { ProposalTable, SubmitBoard, SubmitProblemForm } from "@/modules/proposals";
import { PagePitch, Skeleton } from "@/shared/design-system";
import { useDictionary, useLocale, localePath } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { POINTS, plus } from "@/shared/points";
import { siteUrl } from "@/shared/site";

const path = (locale: string) => localePath(locale, "/submit");
const icons = [Target, Bot, Trophy, Coins];

export default function SubmitPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const session = useSession();
  const navigate = useNavigate();
  const copy = dict.submit;
  usePageMeta({ title: copy.title, description: copy.lede, path: path(locale), siteName: dict.meta.title });
  const login = loginPath(locale, path(locale));

  const manual = (
    <>
      {session.kind === "loading" && (
        <div className="max-w-2xl space-y-4" aria-busy>
          <p role="status" className="sr-only">{copy.checking}</p>
          <Skeleton className="h-14" />
          <Skeleton className="h-48" />
          <Skeleton className="h-10 w-36" />
        </div>
      )}
      {session.kind === "signed-out" && (
        <p>
          {copy.signedOut}{" "}
          <Link to={login} className="font-semibold underline underline-offset-4">{copy.signIn}</Link>
        </p>
      )}
      {session.kind === "signed-in" && (
        <SubmitProblemForm copy={copy} loginHref={login} onSent={(id) => navigate(localePath(locale, `/problems/proposed/${id}`))} />
      )}
    </>
  );

  return (
    <div className="pt-8">
      <PagePitch
        title={copy.heading}
        lede={copy.lede}
        reward={{ ...copy.reward, points: plus(POINTS.submit) }}
        tabs={copy.tabs}
        agentBody={copy.agent.body}
        prompt={copy.agent.prompt.replace("{url}", `${siteUrl}/llms.txt`)}
        copyLabel={copy.agent.copy}
        copiedLabel={dict.home.copied}
        manual={manual}
        tiles={copy.benefits.map((item, i) => ({ ...item, icon: icons[i] }))}
      />
      <div className="mt-4"><SubmitBoard copy={copy} windowCopy={dict.proposed.window} locale={locale} /></div>
      <hr className="mt-8 border-line" />
      <ProposalTable title={copy.recent.title} copy={dict.proposed.table} locale={locale} />
    </div>
  );
}
