"use client";

import { useId } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/design-system";
import { locales, localeNames, type Locale } from "./config";

/**
 * The language picker: the same page in another language. Always shown, even with one language,
 * so people can see which languages exist. Adding one is skills/add-a-language/.
 */
export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const id = useId();
  const rest = pathname.split("/").slice(2).join("/");

  return (
    <div className="flex items-center">
      <label htmlFor={id} className="sr-only">{label}</label>
      <Select value={current} onValueChange={(locale) => router.push(`/${locale}${rest ? `/${rest}` : ""}`)}>
        <SelectTrigger id={id} size="sm" className="border-transparent px-2 text-xs shadow-none hover:border-line">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {locales.map((locale) => (
            <SelectItem key={locale} value={locale} lang={locale}>
              {localeNames[locale]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
