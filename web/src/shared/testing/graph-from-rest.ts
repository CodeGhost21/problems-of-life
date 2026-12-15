// For component tests written against REST routes: GraphQL handlers for fakeApi that answer each small
// component query from the REST route it mirrors (the schema's rule: one root field, one REST GET, the same
// JSON). A REST error becomes a field error with the same code, as the server does.

type Route = (init: RequestInit | undefined, variables: Record<string, unknown>) => Response | Promise<Response>;

const enc = encodeURIComponent;

/** Each query: its root field, the REST path for its variables, and whether the route answers text. */
const mirrors: Record<string, { field: string; path: (v: Record<string, unknown>) => string; text?: boolean; pick?: (body: unknown) => unknown }> = {
  AnswerIntake: { field: "catalogSite", path: () => "/api/catalog/site" },
  CatalogProgram: { field: "catalogProgram", path: (v) => `/api/catalog/${enc(String(v.id))}/problem.totum.py`, text: true },
  ProblemPoints: { field: "problemPoints", path: (v) => `/api/points/problems/${enc(String(v.id))}` },
  ProblemProofs: { field: "problemProofs", path: (v) => `/api/problems/${enc(String(v.id))}/proofs` },
  ProofFile: { field: "proofFile", path: (v) => `/api/submissions/${enc(String(v.id))}/files/${enc(String(v.name))}`, text: true },
  Bounty: { field: "bounty", path: (v) => `/api/bounties?problemId=${enc(String(v.problemId))}` },
};

/** GraphQL handlers that read the given REST handlers (keyed "GET /path"). Queries with no REST route are left out. */
export function graphFromRest(rest: Record<string, Route>): Record<string, Route> {
  const out: Record<string, Route> = {};
  for (const [name, m] of Object.entries(mirrors)) {
    out[`GQL ${name}`] = async (init, variables) => {
      const handler = rest[`GET ${m.path(variables)}`];
      if (!handler) throw new TypeError(`no route for GQL ${name} (${m.path(variables)})`);
      const response = await handler(init, {});
      let data: unknown = null;
      const errors: unknown[] = [];
      if (response.ok) data = m.text ? await response.text() : await response.json();
      else {
        const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
        errors.push({ message: body.message ?? "", path: [m.field], extensions: { code: body.error ?? "internal", status: response.status } });
      }
      return new Response(JSON.stringify({ data: { [m.field]: data }, ...(errors.length ? { errors } : {}) }), { status: 200, headers: { "content-type": "application/json" } });
    };
  }
  return out;
}

/** fakeApi's routes with the GraphQL mirrors of them added. */
export const withGraph = (rest: Record<string, Route>): Record<string, Route> => ({ ...rest, ...graphFromRest(rest) });
