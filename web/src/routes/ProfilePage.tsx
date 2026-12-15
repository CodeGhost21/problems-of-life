import { useParams } from "react-router";
import { useSession } from "@/modules/account";
import { fetchProfile, ProfileSkeleton, ProfileView } from "@/modules/profile";
import { useApiData } from "@/shared/api";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

// A person's page. Profiles are live data, so the build writes no page for each one: the shell loads
// and fetches it. Links shared on X go to /share/u/<handle> on the API, which carries the share tags.
export default function ProfilePage() {
  const { handle = "" } = useParams<{ handle: string }>();
  const dict = useDictionary();
  const locale = useLocale();
  const session = useSession();
  const [state, reload] = useApiData(() => fetchProfile(handle), handle);
  const say = (text: string) => text.replaceAll("{handle}", handle);
  usePageMeta({
    title: say(dict.profile.title),
    description: say(dict.profile.description),
    path: localePath(locale, `/u/${encodeURIComponent(handle)}`),
    siteName: dict.meta.title,
  });

  if (state.kind === "ready") {
    const own = session.kind === "signed-in" && session.user.login.toLowerCase() === state.data.handle.toLowerCase();
    return <ProfileView profile={state.data} dict={dict} locale={locale} own={own} />;
  }
  if (state.kind === "loading") return <ProfileSkeleton handle={handle} copy={dict.profile} />;
  const notFound = state.kind === "error" && state.error.kind === "http" && state.error.status === 404;
  const text =
    state.kind === "off" ? dict.profile.off : notFound ? dict.profile.notFound : dict.profile.error;
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight break-words sm:text-4xl">{handle}</h1>
      <p className="mt-4 text-muted-foreground" aria-live="polite">{text}</p>
      {state.kind === "error" && !notFound && (
        <button type="button" onClick={reload} className="mt-4 min-h-11 rounded-md border border-line px-4 text-sm font-semibold hover:border-litmus">
          {dict.profile.retry}
        </button>
      )}
    </div>
  );
}
