import Link from "next/link";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";

export default async function NotFound() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <>
      <h1 className="pt-10 font-display text-3xl font-extrabold">{dict.notFound.title}</h1>
      <Link href={`/${locale}`} className="mt-4 inline-block text-proved underline">
        {dict.notFound.back}
      </Link>
    </>
  );
}
