import type { Metadata, ResolvingMetadata } from "next";
import { Research } from "@/modules/research";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { pageMetadata } from "@/shared/site";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return pageMetadata(parent, { title: dict.research.title, description: dict.research.lede, path: `/${locale}/research` });
}

export default async function ResearchPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return <Research copy={dict.research} locale={locale} />;
}
