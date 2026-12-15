# Add a module

A module is one feature: problems, submissions, leaderboard, agents.

```
web/src/modules/<name>/
├── components/   React components for this feature
├── lib/          data loading and logic, no JSX
├── types.ts      the shapes this feature owns
└── index.ts      the only file other code imports
```

1. Create only the folders you fill. No empty scaffolding.
2. Export the public surface from `index.ts`. Pages import `@/modules/<name>`, never a deeper path.
3. Use `@/shared/design-system` for UI and take strings from the dictionary as props. Need a component
   it lacks? `npx shadcn@latest add <name>` (from `web/`) puts it in `web/src/shared/design-system/ui/`; export it from
   the design system's `index.ts` and check it in every theme.
4. A module never imports another module's internals. If two need the same thing, move it to `shared/`.
5. Problems and the other data (`data/clean/`, and the database) come from the API at runtime (`/api/catalog`, `modules/problems/lib/use-catalog.ts`); nothing is read at build time. Live data comes from `/api/...` too. Both go through `lib/`. Never from `data/raw/`.
6. Add the page under `web/src/routes/`, register it in `web/src/router.tsx`, keep the page thin, and add its strings to every dictionary.
