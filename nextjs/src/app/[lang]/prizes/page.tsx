import type { Metadata, ResolvingMetadata } from "next";
import { Prizes } from "@/modules/prizes";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { pageMetadata } from "@/shared/site";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return pageMetadata(parent, { title: dict.prizes.title, description: dict.prizes.lede, path: `/${locale}/prizes` });
}

export default async function PrizesPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return <Prizes copy={dict.prizes} locale={locale} />;
}
