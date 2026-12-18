import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Link } from "react-router";
import { Button, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/design-system";
import { localePath, plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { nextSort, peopleRows, type PeopleColumn, type PeopleKind, type PeopleSort } from "../lib/stats";
import { statsKinds, type StatsPerson } from "../types";

interface StatsPeopleProps {
  copy: Dictionary["queue"];
  locale: Locale;
  people: StatsPerson[];
  peopleTotal: number;
  unattributed: number;
}

/** The columns a kind has: proposals are never refused by a check, only formalizations are repaired. */
function columnsFor(kind: PeopleKind): PeopleColumn[] {
  if (kind === "proposal") return ["handle", "sent", "pass", "fail"];
  if (kind === "answer") return ["handle", "sent", "pass", "fail", "invalid"];
  return ["handle", "sent", "pass", "fail", "invalid", "repaired"];
}

/** Who sent the most in the range, one kind at a time or all of them, sortable and searchable. */
export function StatsPeople({ copy, locale, people, peopleTotal, unattributed }: StatsPeopleProps) {
  const s = copy.stats.people;
  const [kind, setKind] = useState<PeopleKind>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<PeopleSort>({ column: "sent", descending: true });
  const number = new Intl.NumberFormat(locale);
  const columns = columnsFor(kind);
  const rows = peopleRows(people, kind, search, sort);
  const heading = (column: PeopleColumn) => {
    if (kind !== "all" && (column === "pass" || column === "fail" || column === "invalid")) return (s.columnsByKind[kind] as Record<string, string>)[column] ?? s.columns[column];
    return s.columns[column];
  };

  return (
    <section aria-labelledby="queue-stats-people" data-stats-people>
      <h3 id="queue-stats-people" className="font-display text-2xl font-bold">{s.title}</h3>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{s.lede}</p>
      <p className="mt-2 text-sm text-muted-foreground" data-people-note>
        {plural(locale, s.total, peopleTotal)}
        {unattributed > 0 && <> {plural(locale, s.unattributed, unattributed)}</>}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{s.kind}</legend>
          <div className="flex flex-wrap gap-2">
            {(["all", ...statsKinds] as PeopleKind[]).map((k) => (
              <Button
                key={k}
                type="button"
                size="sm"
                variant={kind === k ? "default" : "outline"}
                aria-pressed={kind === k}
                data-people-kind={k}
                onClick={() => {
                  setKind(k);
                  if (!columnsFor(k).includes(sort.column)) setSort({ column: "sent", descending: true });
                }}
              >
                {k === "all" ? s.all : copy.kinds[k]}
              </Button>
            ))}
          </div>
        </fieldset>
        <label className="grid gap-1 text-sm font-semibold">
          {s.search}
          <Input type="search" name="handle" className="h-10 w-56" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {people.length === 0 ? (
        <p className="mt-4 border-y border-line py-8 text-muted-foreground">{s.none}</p>
      ) : (
        <Table className="mt-4 tabular-nums" data-people-table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => {
                const active = sort.column === column;
                const Arrow = sort.descending ? ArrowDown : ArrowUp;
                return (
                  <TableHead
                    key={column}
                    aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}
                    className={column === "handle" ? "" : "text-end"}
                  >
                    <button
                      type="button"
                      data-sort={column}
                      aria-label={s.sortBy.replace("{column}", heading(column))}
                      className="inline-flex items-center gap-1 font-semibold hover:underline"
                      onClick={() => setSort(nextSort(sort, column))}
                    >
                      {heading(column)}
                      {active && <Arrow aria-hidden className="size-3.5" />}
                    </button>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="py-6 text-muted-foreground">{s.empty}</TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.handle} data-person={row.handle}>
                  {columns.map((column) =>
                    column === "handle" ? (
                      <TableCell key={column} className="font-semibold">
                        <Link to={localePath(locale, `/u/${encodeURIComponent(row.handle)}`)} className="hover:underline">{row.handle}</Link>
                      </TableCell>
                    ) : (
                      <TableCell key={column} className="text-end" data-column={column}>{number.format(row[column])}</TableCell>
                    ),
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
