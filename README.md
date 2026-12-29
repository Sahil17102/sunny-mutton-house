# Sunny Mutton House

Restaurant ordering website and operations dashboard for Sunny Mutton House.

## Features

- Responsive restaurant landing page, menu, cart, delivery and pickup checkout.
- Customer account, profile, saved addresses and order history.
- Shared PostgreSQL order storage, mobile verified order lookup and status tracking.
- Separate admin login with order management and password changes.
- Public customer reviews stored in PostgreSQL.

## Local development

Install dependencies with `npm install`. Configure `apps/backend/.env` from the example file with a PostgreSQL connection URL, a long random `JWT_SECRET`, and initial `ADMIN_USERNAME` and `ADMIN_PASSWORD`. Then start the API with `npm run dev --workspace apps/backend` and the website with `npm run dev --workspace apps/client`.

The API listens on port 5000. The client reads `VITE_API_URL` from `apps/client/.env`; it defaults to the production API address when unset.

## Deployment

Deploy `apps/backend` as a Node service using `npm install && npm run build --workspace apps/backend` and `npm run start --workspace apps/backend`. Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and a comma-separated `CLIENT_URL` allowlist. The service creates its PostgreSQL tables at startup.

Deploy `apps/client` as a Vite static site using `npm install && npm run build --workspace apps/client`, publish `apps/client/dist`, configure SPA rewrites, and set `VITE_API_URL` to the backend URL. Set `VITE_APP_MODE=admin` and `VITE_CUSTOMER_URL` for the separate admin site.

For **each** frontend static site in Render, open **Redirects/Rewrites** and add a rule with source `/*`, destination `/index.html`, and action **Rewrite**. This lets React Router handle direct visits and reloads such as `/admin` and `/menu`. Render manages this rule in the dashboard; pushing the repository alone does not add it to existing sites.

Checkout currently supports cash on delivery and pickup payment. The site does not collect online payments.
