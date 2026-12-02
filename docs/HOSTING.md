# Shared tester hosting

The [shared tester site](https://rsu-academic-marketplace.onrender.com) runs on Render. Express serves both `client/` and `/api` on that origin. [render.yaml](../render.yaml) defines the Node service, and the [readiness endpoint](https://rsu-academic-marketplace.onrender.com/api/ready) checks the Supabase database.

## Configuration

Connect the Render account and deploy the repository as a Node web service. The blueprint uses a free-plan configuration, `npm --prefix server ci --omit=dev` to build, `npm start` to start and `/api/ready` for health. Verify the selected plan before creating resources. The existing Supabase project supplies the database. See [Render's Express guide](https://render.com/docs/deploy-node-express-app) and [Blueprint reference](https://render.com/docs/blueprint-spec).

Supply these through the provider's runtime secret settings:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_PUBLISHABLE_KEY` (or supported legacy alias)
- `DATABASE_URL` using a direct/session pooler

The blueprint sets production mode, `HOST=0.0.0.0`, one trusted proxy, verified database TLS and the bundled public CA path. Do not upload `.env` or `.git`. The hosted runtime does not need `SEED_PASSWORD`.

The server derives its frontend origin from `RENDER_EXTERNAL_URL` unless `FRONTEND_ORIGIN` is explicitly supplied. An override must be the actual HTTPS origin without a page path. Browser API requests use that origin automatically.

Apply migrations through a trusted owner-capable connection before deploying. The current app requires migrations 001–005, including `005_group_batches.sql`. Never edit applied migrations. Readiness must return 200 before the service is considered available.

## Supabase email redirects

Supabase Auth's Site URL is set to the hosted origin. Its allow-list includes the hosted and local port 3001 versions of `/login.html` and `/forgot-password.html`. Update these settings if the service moves. See [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls).

The frontend consumes Supabase session fragments and removes them from the address bar. Custom templates can send `token_hash` with `type=signup` to login, or `type=recovery` to recovery. Match templates to that callback; arbitrary `code` parameters are not implemented. See [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates).

A generated recovery link and its token worked on the hosted site. Inbox delivery still needs a separate test with a controlled email address. Preconfirmed tester accounts can use the app immediately.

## Optional services

Initially pay-on-collection is enabled; Paystack and Resend are disabled. Gateway testing needs a valid test secret, `PAYSTACK_ENABLED=true`, the HTTPS `/api/payments/webhook` URL and the running reconciliation/expiration worker. Only test keys are accepted.

Resend needs its key and verified sender before `EMAIL_ENABLED=true`. That does not configure Supabase confirmation/recovery email transport. SMS, escrow, commissions and seller payouts are not configured.

## Verify the deployment

1. Confirm provider success and the exact returned HTTPS URL.
2. Open `/api/ready`; it must report a verified database.
3. Browse, sign in and create a fictional cash order. Check seller state.
4. Verify role guards, one inventory edit and HTTPS asset/image loading.
5. Verify confirmation/recovery redirects separately and record delivery limitations.

A blueprint, pushed commit or local browser test is not a hosted URL. Distribute only the actual URL after a successful deployment.
