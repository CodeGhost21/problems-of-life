import { Link, useNavigate } from "react-router";
import { loginPath, useSession } from "@/modules/account";
import { SubmitProblemForm } from "@/modules/community";
import { Skeleton } from "@/shared/design-system";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

const path = (locale: string) => localePath(locale, "/submit");

export default function SubmitPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const session = useSession();
  const navigate = useNavigate();
  const copy = dict.submit;
  usePageMeta({ title: copy.title, description: copy.lede, path: path(locale), siteName: dict.meta.title, noindex: true });
  const login = loginPath(locale, path(locale));

  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{copy.lede}</p>
      <div className="mt-10">
        {session.kind === "loading" && (
          // The form in outline while the session loads: title, body and tags fields, and the button.
          <div className="max-w-2xl space-y-5" aria-busy>
            <p role="status" className="sr-only">{copy.checking}</p>
            <Skeleton className="h-16" />
            <Skeleton className="h-72" />
            <Skeleton className="h-16" />
            <Skeleton className="h-11 w-36" />
          </div>
        )}
        {session.kind === "signed-out" && (
          <p>
            {copy.signedOut}{" "}
            <Link to={login} className="font-semibold underline underline-offset-4">{copy.signIn}</Link>
          </p>
        )}
        {session.kind === "signed-in" && (
          <SubmitProblemForm copy={copy} loginHref={login} onSent={(id) => navigate(localePath(locale, `/community/${id}`))} />
        )}
      </div>
    </div>
  );
}
