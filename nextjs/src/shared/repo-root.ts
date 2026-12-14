import path from "node:path";

/**
 * The repository root: the folder that holds problems/, verifier/, data/ and .github/. The site runs from
 * nextjs/ (npm scripts, and `node server.js` in the Docker image at /repo/nextjs), so the root is one level up.
 * POL_REPO_ROOT lets tests point at a temporary tree.
 */
export const repoRoot = () => process.env.POL_REPO_ROOT ?? path.resolve(process.cwd(), "..");
