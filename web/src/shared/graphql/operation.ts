/**
 * One persisted query: its id (the SHA-256 of its text, which the server keeps) and its name. The types
 * ride along so `useQuery(Op, vars)` knows what comes back. Made by scripts/graphql-codegen.ts.
 */
export interface Operation<TData, TVariables> {
  readonly id: string;
  readonly name: string;
  /** Never set: carries the types only. */
  readonly __types?: { data: TData; variables: TVariables };
}

export type DataOf<O> = O extends Operation<infer D, unknown> ? D : never;
export type VariablesOf<O> = O extends Operation<unknown, infer V> ? V : never;
