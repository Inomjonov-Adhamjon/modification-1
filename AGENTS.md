# FarmBox Backend Reference for React Integration

This document is the backend orientation guide for work in a separate Farmbox React project. It describes the implementation found in this repository; use [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for the route-by-route contracts. Farmbox React does not need access to these backend source files to follow the documented behavior.

## Project Overview

FarmBox is a grocery marketplace backend with:

- Customer and store account signup/login and profile management.
- Public store and product discovery.
- Product detail view tracking for authenticated viewers.
- Customer order creation and history/status updates.
- Active-store product and order management.
- A separate server-rendered admin dashboard for product, user, and store administration.

This is **not a NestJS project**. It is a TypeScript application built with Express 4, Mongoose 6, MongoDB, EJS, JWT cookies for member/store routes, and express-session for admin pages.

## Architecture Explanation

The source is organized in a lightweight controller/service/model style rather than NestJS modules:

- **Routers** (`src/router.ts`, `src/routerAdmin.ts`) register URL paths and middleware. Member/store routes mount at `/`; server-rendered admin routes mount at `/admin`.
- **Controllers** (`src/controller/`) translate Express requests into service calls and choose response formats. The member, product, and order controllers serve the member API; the admin controller serves EJS pages, redirects, and admin mutations.
- **Services** (`src/modules/`) implement database operations and business rules. `Members.service.ts` handles accounts and store lookups; `Product.service.ts` handles catalog and product actions; `Order.service.ts` implements order operations; `View.service.ts` records unique views; `Auth.service.ts` signs and verifies JWTs.
- **DTOs/types** (`src/libs/types/`) are ordinary TypeScript interfaces. They do not validate or transform incoming runtime request data. There is no `class-validator`, global validation pipe, or request DTO whitelist.
- **Entities/schemas** (`src/schema/`) are Mongoose schemas/models and define stored fields, enums, defaults, required fields, indexes, and timestamps.
- **Guards/middleware** are Express functions attached directly to routes, not NestJS guard classes. `verifyAuth` verifies the `accessToken` cookie; `verifyStore` additionally checks store role and active status; `retrieveAuth` is optional auth for product detail; `verifyAdmin` checks the admin session. `multer` middleware processes image uploads.
- **Strategies:** There are no Passport strategies. JWT verification is performed by `Auth.service.ts`; admin authentication uses Express sessions.
- **Decorators:** No application decorators are used.
- **Interceptors:** No NestJS interceptors or response-transform middleware are configured.
- **Middleware:** `src/app.ts` installs static-file serving, URL-encoded and JSON parsers, Morgan logging, cookie parsing, MongoDB-backed sessions, and a middleware that exposes the session member as an EJS local. No CORS middleware or global error handler is installed.
- **Shared utilities:** `src/libs/Errors.ts` defines the error class and status/message enums. `src/libs/config.ts` contains auth duration, order delivery values, Morgan format, and ObjectId conversion. `src/libs/utils/uploader.ts` configures Multer disk storage.

### Request flow

1. `src/server.ts` loads dotenv and connects Mongoose to `MONGO_URL`.
2. After MongoDB connects, it listens on `PORT` (fallback `3004`) with the Express app.
3. Global Express middleware parses bodies/cookies, logs requests, serves `public` and `uploads`, and loads/saves sessions in MongoDB.
4. The router selects the route. Route middleware authenticates (when required), checks store/admin role, or saves multipart uploads.
5. A controller extracts query/body/params and calls the service. Services query or update Mongoose models.
6. Controllers return raw JSON objects/arrays, wrapped JSON, HTML, redirects, or script text according to the particular route. There is no common API envelope.

## Technology Stack

Versions below are the installed versions observed in the current workspace (`npm ls --depth=0`). `package.json` declares version ranges; the lockfile controls the resolved dependency tree.

| Area | Package | Installed version |
|---|---|---:|
| Runtime framework | Express | 4.22.3 |
| Database ODM | Mongoose | 6.13.12 |
| MongoDB driver | mongodb | 3.7.4 |
| Language | TypeScript | 5.9.3 |
| TypeScript execution | ts-node | 10.9.2 |
| View templates | EJS | 3.1.10 |
| Authentication | jsonwebtoken | 8.5.1 |
| Password hashing | bcryptjs | 2.4.3 |
| Sessions | express-session | 1.19.0 |
| MongoDB session store | connect-mongodb-session | 3.1.1 |
| Cookies | cookie-parser | 1.4.7 |
| Multipart uploads | multer | 1.4.5-lts.2 |
| Logging | morgan | 1.12.1 |
| Environment loading | dotenv | 16.6.1 |
| CORS package | cors | 2.8.6 |
| IDs | uuid | 8.3.2 |

Other installed production dependencies include `fs-extra` 11.4.1, `moment` 2.31.0, and `socket.io` 4.8.4. Their presence in `package.json` does not mean a corresponding feature is implemented: no Socket.IO server is initialized in the inspected source, and no CORS middleware is invoked.

TypeScript uses `ES2020`, `NodeNext` module/module resolution, `strict: true`, `rootDir: src`, and `outDir: dist`. Scripts are `start` (`ts-node src/server.ts`), `dev` (`nodemon --exec ts-node src/server.ts`), `build` (`tsc && node extra.js`), and `start:prod` (`node dist/server.js`). The repository has no `extra.js` file in its root; the build script's second step is therefore not verified to succeed. The configured `test` script intentionally exits with “no test specified”; no project test suite is configured.

## Database Architecture

The database is MongoDB through Mongoose. `MONGO_URL` is used both by `mongoose.connect` and the MongoDB session store. Model schemas enable timestamps except the session collection, which is managed by `connect-mongodb-session`.

| Model / collection | Fields and constraints | Relationships / behavior |
|---|---|---|
| `member` / `members` | `memberType` enum `USER/SHOP/ADMIN`, default `USER`; `memberStatus` enum `ACTIVE/BLOCK/DELETE`, default `ACTIVE`; required `memberName`, `memberPhone`, `memberPassword`; optional address, description, image; timestamps. Password has `select: false`. | `memberName` and `memberPhone` have sparse unique indexes. Orders reference member `_id`. |
| `store` / `stores` | `memberType`, default `SHOP`; `storeType` enum; `storeStatus` enum, default `INACTIVE`; required name, phone, password; optional address, description, image; `storePoints` number default `0`; timestamps. Password has `select: false`. | Store name and phone have sparse unique indexes. Products and orders reference store `_id`. |
| `product` / `products` | Required `productType`, name, price, remaining count, and store ID; status defaults `PAUSE`; unit defaults `KG`; images default `[]`; views default `0`; optional description; timestamps. | `storeId` references the `store` model. Unique compound index on name, store ID, and unit. |
| `Order` / `orders` | Required total, delivery amount, member ID, and store ID; `orderStatus` and `storeOrderStatus` each default `PAUSE` and use the order-status enum; timestamps. | References member and store. One order is created per store in a multi-store checkout. |
| `OrderItem` / `orderItems` | Required quantity and item price; order and product IDs are optional at the schema level; timestamps. | The schema declares `orderId` ref `"Order"` and `productId` ref `"Product"`. The registered product model name is lowercase `"product"`, so that product ref is inconsistent. Current service lookup code joins/fetches product data separately rather than relying on this product ref. |
| `View` / `views` | Required view group, member ID/type, product reference ID; timestamps. | Unique compound index on member ID, member type, ref ID, and group, with a partial filter for viewer identity fields. Used to count one product view per authenticated identity. |
| Session collection | Managed by `connect-mongodb-session`. | Used only for admin browser sessions. |

There are no explicit schema constraints for phone formatting, password strength, nonnegative product price/count, image type, or a full order state machine. Mongoose schema validation is present for required fields/enums; update operations enable `runValidators` only when explicitly noted by their service methods. MongoDB IDs are serialized as strings in JSON.

### Order and product business rules

- Order item prices are loaded from active products, not trusted from the client.
- Items are grouped by store; each store gets a separate order and delivery fee.
- Delivery is `5` when a store subtotal is `<= 50`, otherwise `0`.
- Product stock is checked against requested quantity during creation, but the inspected order service does not decrement stock.
- Order creation is not wrapped in a MongoDB transaction; failures while inserting related records can leave partial data.
- Customer order history is paginated but has no total count. Store order/product lists are unpaginated.
- No payment provider, persisted cart, stock reservation, or password-recovery workflow is implemented in the inspected code.

## Authentication and Authorization

### Member/store flow

- `POST /signup` creates a member or store and returns `{"member": ...}`.
- `POST /login` validates account name/password with bcrypt and returns `{"member": ...}`.
- Both set an `accessToken` JWT cookie. The JWT holds `_id` and `memberType`, expires after `AUTH_TIMER` hours, and is verified by custom Express middleware.
- Passwords are hashed using `bcryptjs` on signup. Password fields are schema `select: false`; signup explicitly blanks the password in the created document before returning it.
- The cookie is set with `httpOnly: false`, `sameSite: "lax"`, and `secure` only in production. There is no bearer-header auth.
- `POST /logout` clears the cookie but does not revoke a token on the server.
- Ordinary `verifyAuth` trusts the signed JWT identity without loading current member status. `verifyStore` does query for an active store; inactive stores may log in but cannot use store-only routes until activated. User login separately rejects blocked users and excludes deleted users.
- `GET /product/:id` uses optional auth and silently proceeds anonymously if token parsing/verification fails.

### Admin flow

- Admin pages use a MongoDB-backed Express session, separate from the JWT cookie. The configured lifetime is six hours.
- `/admin/login` sets a session after matching member credentials, but does not itself enforce the `ADMIN` role; the protected route middleware checks it.
- `/admin/signup` requires a profile image and creates only the first admin according to a service-side existence check. It is not guarded by an existing-admin session.
- Admin unauthenticated/unauthorized handling is HTML/script redirect behavior, not an API-style `401`.

### Authorization caveats for integration

- API role restrictions exist only where middleware/service checks are attached; do not infer authorization from a frontend page or a TypeScript union.
- Signup interfaces are not runtime validators. The member schema supports `ADMIN`, while the signup service's non-`SHOP` branch is not explicitly restricted to `USER`. Store creation also passes request properties through to Mongoose, with no whitelist enforcing inactive status. These implementation details mean account/role policy should not be inferred from type declarations alone.
- Admin user update does not hash a supplied password; it is not a valid password-change endpoint.
- There is no password recovery/reset, refresh-token route, explicit member API current-session endpoint beyond `/detail`, or JSON admin-session identity endpoint.

## API Integration Rules

The complete route list, exact request bodies, response shapes, statuses, and endpoint-specific caveats are in [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

For Farmbox React:

1. Use the root member API routes exactly as documented; do not add an assumed `/api` prefix.
2. Use exact methods, casing, enum values, and DTO property names. There is no NestJS DTO validation contract.
3. Member/store auth uses the `accessToken` cookie, not a bearer token. Send credentials when using browser requests. Cross-origin credentialed requests are not configured on the backend; prefer a same-origin proxy unless CORS/cookie settings are intentionally changed and verified.
4. Do not mix admin session endpoints with member JWT endpoints. Admin routes mostly render HTML or redirect and are not a React JSON API.
5. Respect each response shape: some endpoints return raw objects/arrays, some wrap values (`member`, `product`, `order`, `result`, or `data`), and admin routes can return HTML/scripts.
6. Supply pagination/sort values explicitly. Product results and order results do not include total-count metadata.
7. Upload images with the exact multipart field names in the API reference. Do not set `Content-Type` manually for browser `FormData`; file URLs must account for the `/uploads` static mount.
8. Treat response/error formats as endpoint-specific. Custom `Errors` instances serialize `code` and `message`; fallback errors use the same keys; admin errors may be HTML.
9. Do not present unimplemented behavior (password reset, payments, stock decrement, cart persistence, or order transitions) as if the backend supports it.
10. If an integration behaves unexpectedly, verify the route, cookie/origin behavior, and actual service implementation before changing or compensating for backend business logic.

## Error Handling

- Controllers commonly catch errors, log them, and call `res.status(err.code).json(err)` for the custom `Errors` class.
- `Errors.standard` is a plain `{ code, message }` object with status `500`.
- A custom `Errors` instance extends JavaScript `Error`, calls `super()` without a message, then assigns `message`; in this implementation JSON serialization includes both `code` and `message`. The fallback plain object also includes both keys.
- Common custom statuses include `400`, `401`, `403`, `404`, `304`, and `500`. `304` is used by some update failures and should not be treated as a conventional JSON success.
- There is no centralized Express error handler. Multer/parser failures before a controller and some admin view failures may use Express defaults or route-specific HTML/redirect behavior.
- No NestJS exception filters, validation pipes, interceptors, or common error envelope exist.

## Environment Configuration

Never copy secret values into the React project. The following variable names and purposes are derived from source usage; secret values are intentionally omitted.

| Variable | Purpose | Classification |
|---|---|---|
| `MONGO_URL` | MongoDB connection string and session-store URI | Secret |
| `SESSION_SECRET` | Express session signing secret | Secret |
| `SECRET_TOKEN` | JWT signing/verification secret | Secret |
| `PORT` | Listening port; defaults to `3004` | Public deployment configuration |
| `AUTH_TIMER` | JWT and access-cookie duration in hours; defaults to `24` if absent/invalid/zero | Public configuration |
| `NODE_ENV` | Enables `secure` on the member access cookie only when equal to `"production"` | Public deployment configuration |

`dotenv` is invoked in the server entry point. The current ignored local `.env` uses a key named `Port`, while the server reads uppercase `PORT`; that local key does not configure the listening port. `.env` is ignored by Git and must not be copied into the React repository. No frontend secret is required for these browser calls; a React build-time environment variable should contain only the backend's public base URL.

## Backend Development Standards and Decisions

- Preserve the existing Express router → controller → service → Mongoose model separation; do not describe or refactor it as NestJS.
- Keep account, product, and order enums aligned with `src/libs/enums/` if changing backend code.
- Remember TypeScript interfaces do not validate network input. Runtime validation must be explicitly implemented if the contract is to change.
- Password hashes rely on bcrypt in account creation/login. Keep sensitive fields excluded from query results; the current signup controller blanks the password on its created document.
- Store ownership for store product/order operations is enforced using the identity from the verified JWT, not a client-supplied store ID.
- Use the current shared error class only with awareness of its JSON serialization behavior and lack of centralized error middleware.
- Keep image upload field names and upload directories aligned with the route middleware and `/uploads` static mount.
- The repository has no configured API schema generator or meaningful test suite. Verify contract changes against routers, controllers, services, schemas, and browser behavior rather than relying on Swagger or interface declarations.

## Source Areas for Traceability

The behavior summarized here is implemented across `src/app.ts`, `src/server.ts`, `src/router.ts`, `src/routerAdmin.ts`, `src/controller/`, `src/modules/`, `src/schema/`, and `src/libs/`. These are backend traceability references only; the separate React application should integrate using the contracts and behaviors written in the two Markdown documents, not import backend source files.
