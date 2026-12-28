# Sunny Mutton House

A premium restaurant ordering experience with a self-contained demo frontend and an Express/MongoDB API starter. The brand, food imagery and sample prices are demonstration content. Restaurant address, phone, hours, offers and prices should be replaced with verified business details before launch.

## What is included

- Responsive homepage, menu search and category filters, product details, cart, delivery/pickup checkout, order confirmation and tracking demo.
- Demonstration admin overview and kitchen order screen at `/admin` and `/kitchen`.
- React, TypeScript and Vite client with Redux Toolkit cart state, React Router, TanStack Query setup, Framer Motion and Lucide icons.
- Express API with rate limiting, Helmet, CORS, MongoDB/Mongoose models for users, categories, products, orders, coupons, reviews and audit logs, health endpoint and seed script.
- Environment templates and a production client build setup.

## Requirements

Node.js 20+ and npm. MongoDB is optional for the demonstration frontend.

## Run locally

```bash
npm install
npm run dev
```

The client runs at `http://localhost:5173`. To run the API in another terminal:

```bash
npm run dev:server
```

The API health check is `http://localhost:5000/health`. Copy `apps/backend/.env.example` to `apps/backend/.env` to configure it. The default `DEMO_MODE=true` means MongoDB does not need to be running.

## Build

```bash
npm run build
npm run typecheck
```

The static client output is `apps/client/dist`. Configure your hosting provider to serve `index.html` for unknown client routes. The backend compiles to `apps/backend/dist` and starts with `npm run start --workspace apps/backend`.

## Demo and production configuration

`VITE_DEMO_MODE=true` is the client default. The interactive menu/cart/checkout/tracking use local sample data; placing checkout produces a clearly labelled simulated order and never charges a card. API URL is configured with `VITE_API_URL`. Backend `DEMO_MODE=true` returns demonstration data for supported API paths and does not connect to MongoDB. Set `DEMO_MODE=false` and provide `DATABASE_URL` to enable the Mongo-backed endpoints.

Backend environment variables: `PORT` selects the listener; `NODE_ENV` controls error detail; `DEMO_MODE` selects demo versus database mode; `DATABASE_URL` is the Mongo connection string; `JWT_SECRET` is reserved for the planned auth layer; `CLIENT_URL` is a comma-separated CORS allowlist; `ADMIN_URL` documents the admin origin; `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are reserved for payment integration; `CLOUDINARY_*` configure uploads; `SMS_PROVIDER`/`SMS_API_KEY` configure OTP delivery; `EMAIL_PROVIDER`/`EMAIL_API_KEY` configure email; `GOOGLE_MAPS_API_KEY` configures address/location features. Client keys use the corresponding `VITE_*` names.

Seed a configured MongoDB database with `npm run seed --workspace apps/backend`.

## API overview

- `GET /health`
- `GET /api/categories`
- `GET /api/products?page=1&limit=20&q=...&category=...`
- `GET /api/products/:id`
- `POST /api/orders`
- `GET /api/orders/:orderNumber`
- `GET /api/admin/orders`

Responses use `{ "success": true, "data": ... }`; errors use `{ "success": false, "error": { "message": ... } }`.

## Deployment notes

Deploy `apps/client` as a Vite static site (build command `npm install && npm run build --workspace apps/client`, publish `apps/client/dist`) and configure SPA rewrites. Deploy `apps/backend` to a Node host with `npm run build --workspace apps/backend` and `npm run start --workspace apps/backend`; set `PORT`, `NODE_ENV=production`, `DEMO_MODE=false`, `DATABASE_URL`, and an explicit `CLIENT_URL` allowlist. Point the client's `VITE_API_URL` at the API.

## Integration status

Razorpay, OTP, email, WhatsApp, Google Maps, Cloudinary, Socket.IO live updates, production authentication/authorization and a complete content-management API require provider credentials and further integration. The admin and kitchen screens currently show sample data. The API is a starter implementation, not a complete production security review. Do not use it to accept real orders or payments until those integrations, authorization, validation and operational settings are completed.
