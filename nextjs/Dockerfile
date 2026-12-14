# The site as a Next.js server, for Cuttlefish (compose.yaml). Built by deploy/deploy.sh on the host.
# The build context is the repository root (docker build -f nextjs/Dockerfile .): the site reads
# problems/, data/clean/, verifier/litmas.txt and .github/workflows/check-answer.yml next to nextjs/.
FROM node:26-alpine AS build
WORKDIR /repo/nextjs
ENV NEXT_TELEMETRY_DISABLED=1
COPY nextjs/package.json nextjs/package-lock.json ./
RUN npm ci
COPY . /repo
# Share links, the sitemap and join.txt are written at build time, so the address is a build input.
ARG SITE_URL=https://problemsoflife.xyz
ENV SITE_URL=$SITE_URL
RUN npm run check && npm run build

FROM node:26-alpine
# Same layout as the repository: the server runs from /repo/nextjs and reads its files from /repo.
WORKDIR /repo/nextjs
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /repo/nextjs/.next/standalone ./
COPY --from=build /repo/nextjs/.next/static ./.next/static
COPY --from=build /repo/nextjs/public ./public
# Read at request time for problem pages that were not prerendered (src/shared/repo-root.ts).
COPY --from=build /repo/problems /repo/problems
COPY --from=build /repo/data/clean /repo/data/clean
# The pinned litmas install spec: the API hands it to the runners and to `pol check`.
COPY --from=build /repo/verifier/litmas.txt /repo/verifier/litmas.txt
COPY --from=build /repo/.github/workflows/check-answer.yml /repo/.github/workflows/check-answer.yml
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO /dev/null http://127.0.0.1:3000/en || exit 1
CMD ["node", "server.js"]
