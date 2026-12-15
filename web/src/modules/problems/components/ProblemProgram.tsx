import { ArrowUpRight } from "lucide-react";
import { CodeBlock } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { CatalogProgramDocument, fieldState, useQuery } from "@/shared/graphql";
import { apiUrl, newTab } from "@/shared/site";
import { Fetched } from "./Fetched";

export function ProblemProgram({ id, copy, retry }: { id: string; copy: Dictionary["problem"]["program"]; retry: string }) {
  const path = `/api/catalog/${encodeURIComponent(id)}/problem.totum.py` as const;
  // The problem page's query primes this, so it asks nothing there.
  const query = useQuery(CatalogProgramDocument, { id });
  const state = fieldState(query, (d) => d.catalogProgram, "catalogProgram");
  const reload = query.reload;
  const missing = state.kind === "error" && state.error.kind === "http" && state.error.code === "program_not_found";

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 id="problem-program-heading" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h2>
        {state.kind === "ready" && (
          <a {...newTab} href={apiUrl(path)} className="inline-flex items-center gap-1.5 py-1 text-sm text-muted-foreground underline decoration-line underline-offset-4 hover:decoration-current">
            {copy.raw}<ArrowUpRight aria-hidden size={15} />
          </a>
        )}
      </div>
      <p className="mt-2 max-w-prose text-muted-foreground">{copy.body}</p>
      <Fetched state={state} reload={reload} copy={{ loading: copy.loading, error: missing ? copy.missing : copy.error, retry }} rows={3} className="mt-4">
        {(program) => <CodeBlock python source={program} className="mt-4 max-h-[36rem]" />}
      </Fetched>
    </>
  );
}
