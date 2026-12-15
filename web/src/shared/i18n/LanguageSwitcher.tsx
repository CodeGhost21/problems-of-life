import { Languages } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/design-system";
import { locales, localeNames, type Locale } from "./config";
import { localePath } from "./paths";

/**
 * The language picker: a translate symbol that opens the list of languages, each in its own name.
 * Picking one opens the same page in that language. Adding one is skills/maintainers/add-a-language/.
 */
export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const plain = new URLSearchParams(search);
  plain.delete("lang");
  const rest = `${pathname}${plain.size ? `?${plain}` : ""}${hash}`;

  return (
    <Select value={current} onValueChange={(locale) => navigate(localePath(locale, rest))}>
      <SelectTrigger
        aria-label={`${label}: ${localeNames[current]}`}
        title={`${label}: ${localeNames[current]}`}
        className="size-9 justify-center border-transparent p-0 text-muted-foreground bg-transparent shadow-none hover:bg-band dark:bg-transparent dark:hover:bg-band hover:text-ink data-[size=default]:h-9 [&>svg:last-child]:hidden"
      >
        <SelectValue>
          <Languages aria-hidden="true" className="size-4" />
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        {locales.map((locale) => (
          <SelectItem key={locale} value={locale} lang={locale}>
            {localeNames[locale]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
