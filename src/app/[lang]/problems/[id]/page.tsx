import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { getProblem, getProblems, ProblemDetail } from "@/modules/problems";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { pageMetadata } from "@/shared/site";

export function generateStaticParams(): { id: string }[] {
  return getProblems().map(({ id }) => ({ id }));
}

export async function generateMetadata(
  { params }: PageProps<"/[lang]/problems/[id]">,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  const problem = getProblem(id);
  if (!problem) return {};
  return pageMetadata(parent, { title: problem.title, description: problem.proves, path: `/${locale}/problems/${id}` });
}

export default async function ProblemPage({ params }: PageProps<"/[lang]/problems/[id]">) {
  const [{ id }, dict, locale] = await Promise.all([params, getDictionary(), getLocale()]);
  const problem = getProblem(id);
  if (!problem) notFound();
  return <ProblemDetail problem={problem} dict={dict} locale={locale} />;
}
