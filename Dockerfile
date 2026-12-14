# The site as a Next.js server, for Cuttlefish (compose.yaml). Built by deploy/deploy.sh on the host.
FROM node:26-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Share links, the sitemap and join.txt are written at build time, so the address is a build input.
ARG SITE_URL=https://problemsoflife.xyz
ENV SITE_URL=$SITE_URL
RUN npm run check && npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# Read at request time for problem pages that were not prerendered (src/modules/problems/lib).
COPY --from=build /app/problems ./problems
# The pinned litmas install spec: the API hands it to the runners and to `pol check`.
COPY --from=build /app/verifier/litmas.txt ./verifier/litmas.txt
COPY --from=build /app/.github/workflows/check-answer.yml ./.github/workflows/check-answer.yml
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO /dev/null http://127.0.0.1:3000/en || exit 1
CMD ["node", "server.js"]
