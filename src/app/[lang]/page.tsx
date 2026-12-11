import { getProblems, ProblemList } from "@/modules/problems";
import { getDictionary } from "@/shared/i18n/dictionaries";

export default async function HomePage() {
  const [dict, problems] = await Promise.all([getDictionary(), getProblems()]);
  return (
    <>
      <h1 className="max-w-3xl font-display text-4xl leading-tight font-extrabold text-balance sm:text-5xl">
        {dict.home.title}
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{dict.home.lede}</p>
      <div className="mt-10">
        <ProblemList problems={problems} dict={dict} />
        <p className="mt-3 text-sm text-muted">{dict.home.sample}</p>
      </div>
    </>
  );
}
