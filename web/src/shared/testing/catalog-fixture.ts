// A small catalog in the API's shapes (GET /api/catalog, /api/catalog/{id}, /api/catalog/site), for tests
// that render pages which read the problems. Plain objects, so shared/ imports no module.

const summary = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  id,
  title,
  kind: "problem",
  state: "open",
  answerable: true,
  topic: "chemistry",
  field: "",
  summary: `${title}: what a proof would show.`,
  tags: [],
  source: null,
  parent: null,
  pieces: null,
  ...over,
});

const wikipedia = { id: "wikipedia-being-stated", label: "Wikipedia", license: "CC BY-SA 4.0" };
const stated = (id: string, title: string, topic: string, field: string, over: Record<string, unknown> = {}) =>
  summary(id, title, { kind: "stated", state: "stated", answerable: false, topic, field, source: wikipedia, ...over });

export const catalogItems = [
  summary("escape-for-good", "Does a body above escape speed leave for good?", { kind: "pipeline-test", topic: "physics", summary: "The body never falls back." }),
  summary("dopamine-charge-at-blood-ph", "Dopamine charge at blood pH", { state: "proved" }),
  summary("heavy-hydrogen-slows-a-drug", "Heavy hydrogen slows a drug", { pieces: { total: 1, proved: 0 } }),
  summary("enzyme-kinetics", "Enzyme kinetics", { parent: "heavy-hydrogen-slows-a-drug" }),
  stated("turbulent-flow", "Turbulent flow", "physics", "Fluid dynamics"),
  stated("supermassive-black-holes", "Supermassive black holes", "astronomy", "Black holes"),
  stated("galaxy-rotation-problem", "Galaxy rotation problem", "astronomy", "Galaxies"),
  stated("alfvenic-turbulence", "Alfvenic turbulence", "physics", "Plasma physics", { source: { id: "totum-world-gaps", label: "totum's world map", license: "MIT" } }),
  stated("isotope-half-life-and-dose", "Isotope half-life and dose", "chemistry", "Worth solving", { source: { id: "human-problems", label: "Written by us", license: "" } }),
  ...Array.from({ length: 30 }, (_, i) => stated(`stated-${i + 1}`, `Stated problem ${i + 1}`, "quantum", "Quantum field")),
];

const ids = ["isotope-half-life-and-dose", "heavy-hydrogen-slows-a-drug", "dopamine-charge-at-blood-ph", "supermassive-black-holes", "galaxy-rotation-problem", "alfvenic-turbulence", "turbulent-flow"];
const bounty = (id: string, topic: string, pieces: string[]) => ({
  id,
  title: id === "black-holes" ? "Understand black holes" : `Grand bounty ${id}`,
  tagline: "A tagline.",
  pitch: "A pitch.",
  doesNotShow: "What a proof would not show.",
  topic,
  pieces,
});

export const grandBounties = [
  bounty("cancer", "chemistry", ids.slice(0, 3)),
  bounty("brain-tumours", "chemistry", ids.slice(0, 2)),
  bounty("new-drug", "chemistry", ids.slice(1, 3)),
  bounty("black-holes", "astronomy", ids.slice(3, 5)),
  bounty("dark-matter", "astronomy", ids.slice(4, 5)),
  bounty("room-temperature-superconductor", "physics", ids.slice(5, 6)),
  bounty("fusion", "physics", ids.slice(5, 6)),
  bounty("turbulence", "physics", ids.slice(6, 7)),
];

export const catalogSite = {
  totumVersion: "0.4.0",
  intake: "pull-requests",
  grandBounties,
  sources: [
    { id: "totum-world-gaps", file: "totum-world-gaps.json", label: "totum's world map", note: "", attribution: "Gaps read from totum.", license: "MIT", fetched: "2026-12-12", count: 1 },
    { id: "wikipedia-being-stated", file: "wikipedia-being-stated.json", label: "Wikipedia", note: "", attribution: "Text from Wikipedia, CC BY-SA 4.0.", license: "CC BY-SA 4.0", fetched: "2026-12-13", count: 36 },
  ],
};

/**
 * fakeApi handlers for the catalog: the GraphQL queries (catalogGraph) and, for code that still reads
 * REST, GET /api/catalog (one page), /api/catalog/site and each /api/catalog/{id}.
 */
export function catalogRoutes(site: Record<string, unknown> = catalogSite): Record<string, () => Response> {
  const body = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });
  const routes: Record<string, () => Response> = {
    "GET /api/catalog?limit=1000&offset=0": () => body({ total: catalogItems.length, offset: 0, items: catalogItems, facets: {} }),
    "GET /api/catalog/site": () => body(site),
    ...catalogGraph(site as typeof catalogSite),
  };
  for (const item of catalogItems) {
    routes[`GET /api/catalog/${item.id}`] = () =>
      body({ ...item, plan: null, gap: null, reduction: null, children: [], createdAt: null, sourceInfo: null, ...(item.kind === "stated" ? { entry: { id: item.id, title: item.title, topic: item.topic, summary: item.summary, waitingOn: "A statement.", link: "" } } : { theorem: "t", proves: item.summary, doesNotProve: "", origin: "Somewhere.", statement: "s", program: "p" }) });
  }
  return routes;
}

const graphBody = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } });

/** One problem in full, as the problem page's query gives it (catalogItem), without its joined parts. */
export function catalogDetailGraph(id: string, over: Record<string, unknown> = {}) {
  const item = catalogItems.find((i) => i.id === id);
  if (!item) return null;
  const stated = item.kind === "stated";
  return {
    ...item,
    theorem: stated ? null : "t",
    proves: stated ? null : item.summary,
    doesNotProve: stated ? null : "",
    origin: stated ? null : "Somewhere.",
    statement: stated ? null : "s",
    statementSha256: null,
    plan: null,
    gap: null,
    reduction: null,
    children: [],
    createdAt: null,
    entry: stated ? { id: item.id, title: item.title, topic: item.topic, summary: item.summary, waitingOn: "A statement.", link: "" } : null,
    credit: null,
    sourceInfo: null,
    votes: 0,
    bounty: null,
    points: null,
    programFile: null,
    answers: null,
    proofs: null,
    ...over,
  };
}

/**
 * fakeApi handlers for the catalog's GraphQL queries (problems module, graphql/): the list, the site
 * data and how answers arrive. Pages' own queries are answered by their tests.
 */
export function catalogGraph(site: typeof catalogSite | Record<string, unknown> = catalogSite): Record<string, () => Response> {
  const intake = { totumVersion: site.totumVersion, intake: site.intake };
  return {
    "GQL CatalogList": () => graphBody({ catalog: { total: catalogItems.length, items: catalogItems }, catalogSite: intake }),
    "GQL CatalogSite": () => graphBody({ catalogSite: site }),
    "GQL AnswerIntake": () => graphBody({ catalogSite: intake }),
  };
}
