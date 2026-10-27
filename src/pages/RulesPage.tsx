import { Markdown } from "@/components/Markdown";
import { QueryState } from "@/components/QueryState";
import { useApi } from "@/hooks/use-api";
import type { RulesPage as RulesPageData } from "@/lib/types";

export default function RulesPage() {
  const { data: page, loading, error, reload } = useApi<RulesPageData>("/rules");
  return <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
    <p className="eyebrow">Seattle Fives / On the field</p>
    <h1 className="text-4xl sm:text-5xl font-bold mt-3 mb-8">{page?.title || "Rules"}</h1>
    <QueryState loading={loading} error={error} retry={reload} />
    {page && !loading && !error && <>
      {page.description.trim() && <div className="text-lg mb-10"><Markdown>{page.description}</Markdown></div>}
      {!page.description.trim() && !page.sections.length && <p className="panel p-8 text-muted-foreground">Rules will be posted here soon. Please check back before your next game.</p>}
      <div className="space-y-6">
        {page.sections.map((section, index) => <section key={section.id} className="panel p-5 sm:p-8" aria-labelledby={`rules-section-${index}`}>
          <h2 id={`rules-section-${index}`} className="text-2xl sm:text-3xl font-bold mb-5">{section.title}</h2>
          <Markdown>{section.description}</Markdown>
        </section>)}
      </div>
    </>}
  </main>;
}
