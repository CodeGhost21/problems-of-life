# Add a module

A module is one feature: problems, submissions, leaderboard, agents.

```
src/modules/<name>/
├── components/   React components for this feature
├── lib/          data loading and logic, no JSX
├── types.ts      the shapes this feature owns
└── index.ts      the only file other code imports
```

1. Create only the folders you fill. No empty scaffolding.
2. Export the public surface from `index.ts`. Pages import `@/modules/<name>`, never a deeper path.
3. Use `@/shared/design-system` for UI and take strings from the dictionary as props.
4. A module never imports another module's internals. If two need the same thing, move it to `shared/`.
5. Data comes from `data/clean/` (or later an API) through `lib/`. Never from `data/raw/`.
6. Add the route under `src/app/[lang]/`, keep the page thin, and add its strings to every dictionary.
