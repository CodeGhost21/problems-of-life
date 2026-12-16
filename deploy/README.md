# Deploying the website

The frontend Dockerfile builds the Vite site and copies its output into an
unprivileged Nginx image. The browser sends requests to
`https://api.problemsoflife.xyz`, including sign-in and signed-in actions. Nginx
serves the site HTML and fetches the problem metadata, live sitemaps,
text files, and social cards from the API.

**Deploy site** uses GitHub OIDC to publish
`tinyhumansai/problems-of-life-site` to ECR and roll the site Deployment. It
uploads the hashed build assets to `s3://problems-of-life-static-prod/assets/`
before changing the pods. CloudFront serves them at
`https://static.problemsoflife.xyz`. An older browser tab can still load assets
from its original build.

The GitHub `production` environment admits only the `main` branch. Its
`AWS_ROLE_ARN` variable names `GitHubActionsProblemsOfLifeSiteDeploy`.
The dedicated role can publish the site image and asset files and roll only the
site Deployment. The repository variable `SPLIT_PRODUCTION_ENABLED` must be
`true` to allow a rollout. A manual run with **publish_only** builds and publishes
the first image without touching Kubernetes.

When editing a persisted GraphQL query, coordinate its manifest update with
the API before deploying the new frontend. For local development, Vite can
still proxy API requests. For the Docker setup, build with `API_URL` pointing
to the browser-visible API origin and `CONTENT_UPSTREAM` pointing to the
API address that Nginx can reach using its own network.
