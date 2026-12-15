FROM node:26-alpine AS build
WORKDIR /repo/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
COPY data/clean/ /repo/data/clean/
ARG SITE_URL=https://problemsoflife.xyz
ARG API_URL=https://api.problemsoflife.xyz
ARG ASSET_BASE_URL=
ARG VITE_SENTRY_DSN=
ARG VITE_SENTRY_RELEASE=
ARG VITE_OPENPANEL_CLIENT_ID=
ARG VITE_OPENPANEL_API_URL=
RUN npm run check && npm run build -- ${ASSET_BASE_URL:+--base="$ASSET_BASE_URL/"}

FROM nginxinc/nginx-unprivileged:1.30-alpine
ARG API_URL=https://api.problemsoflife.xyz
ARG CONTENT_UPSTREAM=http://problems-of-life.problems-of-life.svc.cluster.local
COPY --from=build /repo/web/dist/ /usr/share/nginx/html/
COPY deploy/nginx-site.conf /etc/nginx/site.conf.template
USER root
RUN PUBLIC_API_ORIGIN="$API_URL" CONTENT_UPSTREAM="$CONTENT_UPSTREAM" \
    envsubst '${PUBLIC_API_ORIGIN} ${CONTENT_UPSTREAM}' </etc/nginx/site.conf.template >/etc/nginx/conf.d/default.conf
USER 101
EXPOSE 8080
