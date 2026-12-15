# Deploying the website

**Deploy site** runs after changes to the site or bundled data land on `main`.
To deploy on demand, open **Actions → Deploy site → Run workflow** and select
`main`. The run links to the backend deploy and reports its result.

The backend's `deploy-prod.yml` checks out frontend `main`, builds the site and
API into one Docker image, pushes it to ECR, uploads the static assets, and
rolls the production EKS Deployment to the image digest. Both repositories use
the same rollout queue. The backend publishes the two source commits with the
image and rolls back an unhealthy rollout.

## GitHub setup

Configure the frontend's `production` environment to admit only the branch
`main`. Set the environment variable `DEPLOY_APP_CLIENT_ID` and environment
secret `DEPLOY_APP_PRIVATE_KEY` for a dedicated organization GitHub App.
Install the app only on `tinyhumansai/pol-golang-backend` with repository
**Actions: read and write**. The frontend exchanges the key for a short-lived
installation token to start and track the workflow. The backend uses its own
GitHub OIDC role for AWS.
