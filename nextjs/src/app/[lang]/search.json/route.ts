import { searchIndex } from "@/modules/search";
import { hasLocale, locales } from "@/shared/i18n/config";
import { loadDictionary } from "@/shared/i18n/dictionaries";

// The search index for one language, fetched by the search box the first time it opens.
export async function GET(_: Request, { params }: RouteContext<"/[lang]/search.json">) {
  const { lang } = await params;
  if (!hasLocale(lang)) return new Response(null, { status: 404 });
  return Response.json(searchIndex(await loadDictionary(lang), lang));
}

export function generateStaticParams(): { lang: string }[] {
  return locales.map((lang) => ({ lang }));
}

// Built once per language at build time.
export const dynamic = "force-static";
