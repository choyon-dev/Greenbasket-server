# GreenBasket API

The server of GreenBasket, a single-vendor online grocery store for Bangladesh. Customers browse aisles, ask a shopping assistant, order with cash on delivery or a card, and follow every step of their order. One store runs everything from a dashboard, with staff accounts for the team. Prices are in BDT (৳).

|                   |                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| Live website      | [greenbasket-client-ten.vercel.app](https://greenbasket-client-ten.vercel.app)                             |
| API               | [greenbasket-server-briv.onrender.com/api/health](https://greenbasket-server-briv.onrender.com/api/health) |
| Client repository | [Greenbasket-Client](https://github.com/choyon-dev/Greenbasket-Client)                                     |

This repository also holds the project documents in [docs/](docs/README.md): the assignment, requirements checklist, decisions, architecture, database, API, business rules, design system, test plan and deployment.

## What the API does

- **Catalogue:** products, a category tree three levels deep with category pages, search, filters, sorting and paging, all from the server.
- **Cart and checkout:** carts for guests and customers, merged at sign-in. Prices, delivery and totals are always calculated here. A coupon, a quote that detects price changes, and an idempotency key so repeated taps place one order.
- **Payments:** cash on delivery, or Stripe in test mode. Only Stripe's webhook and the server's own check decide whether an order is paid. Refunds from the dashboard.
- **Orders:** status steps with history, cancellation rules, receipts, notes and CSV export. Stock changes only through recorded adjustments.
- **Shopping assistant:** finds relevant products in MongoDB, removes personal data from the question, asks the model through OpenRouter or Claude, whichever the owner chooses, with the other as a fallback, and keeps only product IDs that really exist. Rate limited, with quota and timeout handling. For signed-in customers it also uses their orders, without anything that identifies them, and may only propose actions from a fixed list, which the server checks against this customer's orders and the shop's stock before the customer confirms them. It also knows the store's delivery, payment, hours, pages and offers, follows the owner's notes and answers from the dashboard, links to pages of the shop, and counts what customers asked for that the shop does not sell.
- **Content:** home page sections, pages, a blog with scheduled posts, and reviews from customers who received the product.
- **Accounts:** Better Auth with email and Google, password reset, staff invitations and four kinds of staff (owner, store manager, content manager, order staff), each with its own permissions, plus an activity log.
- **Integrations:** the keys for Stripe, OpenRouter, Claude, Cloudinary and Brevo are entered and tested in the dashboard and stored encrypted with `SETTINGS_ENCRYPTION_KEY`.
- **Security:** helmet, strict CORS, rate limits, Zod validation on every input, escaped search, and no secret ever sent to the client.

## Technology

Node.js 22.22 or newer, Express 5, TypeScript, Mongoose and MongoDB Atlas, Zod, Better Auth, Stripe, OpenRouter, the Anthropic SDK for Claude, Cloudinary, Brevo and pino. Tests use Vitest, Supertest and an in-memory MongoDB.

The assignment names SSLCommerz and Gemini. This project uses Stripe in test mode and OpenRouter instead; the reasons are in [the decisions](docs/02-decisions.md).

## Run it locally

You need Node.js 22.22 or newer and a MongoDB Atlas database; see [accounts setup](docs/09-accounts-setup.md).

1. Run `npm install`.
2. Copy `.env.example` to `.env` and fill in the required values.
3. Run `npm run seed:admin` once to create the owner account, and `npm run seed:content` to add the demo products, pictures, pages and blog posts.
4. Run `npm run dev`. The API listens on port 5000.

To try the whole shop without any account, clone the client next to this repository and run `npm run demo` there. It starts this API with a temporary database and sample content.

## Commands

| Command                      | Purpose                                                                   |
| ---------------------------- | ------------------------------------------------------------------------- |
| `npm run dev`                | Start with automatic reload                                               |
| `npm run check`              | Format check, lint, types, tests and build. Run before each commit        |
| `npm test`                   | Unit and API tests. They need no accounts                                 |
| `npm run build`              | Production build                                                          |
| `npm start`                  | Run the build                                                             |
| `npm run seed:admin`         | Create the owner account                                                  |
| `npm run seed:demo-accounts` | Create the owner and customer accounts for the evaluation                 |
| `npm run seed:catalogue`     | Add the demo products. Refuses production unless asked                    |
| `npm run seed:content`       | Add the full demo content and keep edits. Refuses production unless asked |
| `npm run e2e:server`         | The temporary API that the client's browser tests and demo start          |

## Environment variables

The names and their purpose are in [.env.example](.env.example). Never commit real values.

## Owner account

There is no sign-up for staff. Run `npm run seed:admin` with `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` set, then remove the password from `.env`. The owner invites the rest of the team from the dashboard.

## Demo access

| Account  | Email                                   | Password           | Can do                                             |
| -------- | --------------------------------------- | ------------------ | -------------------------------------------------- |
| Owner    | `owner.demo@greenbasket.example.com`    | `GreenOwner2026`   | The whole dashboard at `/admin`, settings included |
| Customer | `customer.demo@greenbasket.example.com` | `GreenShopper2026` | Shop, check out, follow orders, the account page   |

These accounts exist only for the evaluation. Sign in at the live site's Sign in page. Pay by card with the Stripe test card below, or choose cash on delivery.

`npm run seed:demo-accounts` creates them, or resets their passwords, from the `DEMO_` variables.

## Payment in test mode

Card payments use Stripe in test mode, so no money moves. Use the card number `4242 4242 4242 4242`, any future date and any three digits. Cash on delivery works without any payment account.

## Deployment

The API deploys to Render with the [render.yaml](render.yaml) blueprint. The steps, the checks after deployment and the limits of the free tiers are in [deployment and submission](docs/11-deployment-and-submission.md).

**Known limits of the free tiers:** the server sleeps when idle, so the first request after a pause can take about a minute. Atlas, Cloudinary, Brevo and OpenRouter have quotas, and Claude needs prepaid credit.
