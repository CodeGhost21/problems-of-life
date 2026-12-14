import { llmsText } from "@/modules/join";
import { locales } from "@/shared/i18n/config";
import { loadDictionary } from "@/shared/i18n/dictionaries";

// For agents: the whole site in one Markdown file (llmstxt.org), built at build time.
export async function GET() {
  const locale = locales[0];
  return new Response(llmsText(await loadDictionary(locale), locale), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

// Built once at build time.
export const dynamic = "force-static";
