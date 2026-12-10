# FarmBox Backend API Reference

This reference describes the Express/Mongoose implementation currently in this repository. It is not a NestJS API. The route and response descriptions below are based on the registered routers, controllers, services, schemas, and middleware; there is no configured Swagger/OpenAPI specification.

## Base URL and request conventions

- The member-facing router is mounted at `/`. The admin router is mounted at `/admin`.
- The server listens on `PORT`, falling back to port `3004`. The checked local environment file uses the differently named key `Port`, which the server does not read. No production base URL is established by the source.
- JSON and URL-encoded bodies are parsed globally. Routes do not use DTO validation middleware; TypeScript interfaces are compile-time only. Mongoose schema validation applies where noted.
- The backend does not configure CORS. A browser app served from another origin cannot rely on cross-origin requests or credentialed cookies working until CORS is deliberately configured (or requests are proxied/same-origin).
- There is no global response envelope, serializer, validation pipe, or exception filter. JSON, HTML, redirects, and script responses are returned depending on the route.
- All API routes below are relative to the backend origin. There is no `/api` prefix.

## Authentication and authorization

### Member/store API

- Login and signup return an `accessToken` cookie containing a signed JWT. Protected routes read the cookie using `cookie-parser`; they do not read a bearer token from `Authorization`.
- Cookie name: `accessToken`. It is set with `maxAge` equal to `AUTH_TIMER` hours (default `24`), `sameSite: "lax"`, `secure` only when `NODE_ENV === "production"`, and `httpOnly: false`. No explicit cookie domain or path is set when issuing it.
- The JWT contains `_id` and `memberType` and expires after `AUTH_TIMER` hours. The default is used when `AUTH_TIMER` is absent, invalid, or zero.
- For a separate browser frontend, use `credentials: "include"` / `withCredentials: true` when appropriate, but this alone is insufficient: the backend has no CORS middleware, and a cross-origin deployment needs compatible CORS and cookie settings. A same-origin reverse proxy is the currently compatible approach without backend changes.
- `POST /logout` only clears the browser cookie; it does not revoke a JWT server-side.
- `verifyAuth` verifies the JWT claims but does not reload the member. A blocked/deleted account can retain a previously issued token until it expires; routes with additional database checks may behave differently.
- Store-only routes also require a database-confirmed `ACTIVE` store. A valid user token receives `403`.
- `GET /product/:id` is optional-auth: it attempts to read `accessToken`; invalid tokens are ignored and the request continues unauthenticated.

### Admin web routes

- Admin routes use `express-session` backed by MongoDB collection `sessions`, not the member API JWT cookie.
- The default Express session cookie name is `connect.sid`; the configured session lifetime is six hours. The session middleware uses `SESSION_SECRET`, `resave: true`, and `saveUninitialized: true`.
- Protected admin routes require `req.session.member.memberType === "ADMIN"`. Unauthenticated/non-admin access is answered with HTML containing a JavaScript alert and redirect, not a JSON `401` response.
- Admin login itself does not require the submitted member to be an admin; it creates a session for any matching member, after which protected admin routes perform the role check.

## Pagination, filtering, and sorting

- `GET /product/all` accepts `page`, `limit`, and `order` query parameters, plus optional `productType`, `search`, and `storeId`. When supplied, `storeId` must be a 24-character hexadecimal MongoDB ObjectId and filters results to that store. An invalid `storeId` returns HTTP `400`. It returns only an array; there is no total count or pagination metadata. In practice `page`, `limit`, and `order` must be supplied for meaningful results; the controller does not validate missing or malformed values.
- Product search uses a case-insensitive regular expression against `productName`. The search string is not escaped before making the regex.
- `order=productPrice` sorts ascending by price. Every other `order` string is used as a sort field with descending order; it is not restricted to a whitelist.
- `GET /order/all` requires positive integer `page` and `limit`; optional `orderStatus` must be a `OrderStatus` enum value. It returns an array without total count.
- Store orders and store products are unpaginated.

## File uploads and image URLs

- `POST /update` accepts multipart form data with up to one `memberImage` and one `storeImage`; uploading both is rejected.
- `POST /storeProduct/create` accepts multipart form data with one to five files under `productImages`.
- Admin signup accepts a single `memberImage` file.
- Multer writes files under `uploads/members` or `uploads/products`, using a UUID plus the original filename extension. The uploader does not enforce MIME type or file-size limits in its configuration.
- Files are served under `/uploads` from the process-relative `./uploads` directory. Stored image strings are filesystem-style paths from Multer, commonly `uploads/members/<filename>` or `uploads/products/<filename>`; construct a browser URL by using the corresponding `/uploads/<folder>/<filename>` form, avoiding a duplicated `uploads` segment.
- Upload errors that occur before the controller are not normalized by a project-level error handler. Do not assume they use the JSON error format below.

## Data shapes and enums

Enum values are case-sensitive.

```ts
type MemberType = "USER" | "SHOP" | "ADMIN";
type MemberStatus = "ACTIVE" | "BLOCK" | "DELETE";
type StoreType =
  | "FRUIT_STORE"
  | "VEGETABLE_STORE"
  | "MEAT_STORE"
  | "DAIRY_STORE"
  | "BREAD_STORE";
type StoreStatus = "ACTIVE" | "INACTIVE";
type ProductType = "VEGETABLE" | "FRUIT" | "MEAT" | "DAIRY" | "BREAD";
type ProductUnit = "KG" | "GRAM" | "LITER" | "ML" | "PIECE" | "BOX";
type ProductStatus = "ACTIVE" | "PAUSE" | "SOLD_OUT";
type OrderStatus = "PAUSE" | "PROCESS" | "FINISH" | "DELETE";
type StoreOrderStatus = "PAUSE" | "PROCESS" | "FINISH" | "DELETE";
```

The schemas add MongoDB `_id`, `createdAt`, and `updatedAt` values where timestamps are enabled. Password schema fields have `select: false`. There are no explicit field-length, numeric-range, phone-format, or password-strength constraints.

## Error behavior

The `Errors` class is sent directly through `res.json(err)`. Its constructor calls `super()` without a message and then assigns `this.message`; in this implementation both `code` and the assigned `message` serialize. A custom error body is therefore ordinarily `{"code":<status>,"message":"<implementation message>"}`. The fallback `Errors.standard` is a plain object and serializes as `{"code":500,"message":"Something went wrong!"}`.

Custom error messages named in the endpoint sections are the values serialized in the `message` property for the custom `Errors` class. There is no central Express error middleware. Unexpected exceptions caught by controllers generally become the fallback `500` object. Some admin form and authorization handlers return script/HTML responses instead.

## Member and store endpoints

### Endpoint: Member or store signup

- Feature: Member/store accounts
- Method: `POST`
- Route: `/signup`
- Authentication: Not required
- Role: No route-level role requirement
- Path/query parameters: None
- Headers: `Content-Type: application/json`

**Request body:**

There is no runtime DTO validator. Send the relevant member or store fields. The database requires the name, phone, and password for the selected schema; `memberType` selects the store branch only when its value is exactly `SHOP`.

```ts
type SignupRequest =
  | {
      memberType: "USER";
      memberName: string;
      memberPhone: string;
      memberPassword: string;
      memberAddress?: string;
      memberDesc?: string;
      memberImage?: string;
    }
  | {
      memberType: "SHOP";
      storeName: string;
      storePhone: string;
      storePassword: string;
      storeType: StoreType;
      storeAddress?: string;
      storeDesc?: string;
      storeImage?: string;
    };
```

**Validation and behavior:**

- `SHOP` requires `storeName`, `storeType`, `storePhone`, and `storePassword` in the service; the Mongoose store schema also requires `storeName`, `storePhone`, and `storePassword`.
- Every other `memberType` value enters the member branch and attempts to hash `memberPassword`; the member schema then validates required `memberName`, `memberPhone`, and `memberPassword`. The API does not explicitly restrict this branch to `USER`.
- Passwords are hashed with `bcryptjs`.
- Store status defaults to `INACTIVE`. There is no request DTO whitelist; extra schema-supported request properties can pass through `create`, so do not treat the default as a server-enforced status policy.
- Duplicate/index or schema failures from this service are caught and mapped to `400`.

**Successful response:**

HTTP `200`, `{"member": <created member-or-store document>}`. The controller explicitly blanks the password field before returning the newly created document; it may appear as an empty string. Example shape only:

```json
{
  "member": {
    "_id": "65f000000000000000000001",
    "memberType": "USER",
    "memberStatus": "ACTIVE",
    "memberName": "alex",
    "memberPhone": "+15551234567",
    "memberPassword": "",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

For a store signup the `member` value instead contains store fields (`storeName`, `storeType`, `storeStatus`, etc.) and `storePassword: ""`.

**Possible errors:**

- `400`: service maps signup failures to `USED_NICK_PHONE` (including validation and duplicate-key failures); serialized body ordinarily `{"code":400,"message":"You are inserting already used nick or phone!"}`.
- `401`: token-creation failure, implementation message `CREATE_FAILED`.
- `500`: fallback body `{"code":500,"message":"Something went wrong!"}`.

**Frontend integration notes:** On success the response also sets the `accessToken` cookie. Do not expect token JSON. A browser frontend needs to preserve/send the cookie on later calls. Image fields here are strings, not file uploads.

### Endpoint: Member or store login

- Feature: Member/store authentication
- Method: `POST`
- Route: `/login`
- Authentication: Not required
- Role: `USER` or `SHOP`; admin uses the separate `/admin/login` flow
- Path/query parameters: None
- Headers: `Content-Type: application/json`

**Request body:**

```ts
type LoginRequest =
  | { memberType: "USER"; memberName: string; memberPassword: string }
  | { memberType: "SHOP"; storeName: string; storePassword: string };
```

The service trims the selected account name before lookup. Password strings are compared with `bcryptjs`; there is no explicit length or complexity validation.

**Successful response:**

HTTP `200`, `{"member": <member-or-store document>}`. Password is omitted because it is `select: false` on database reads. Example:

```json
{
  "member": {
    "_id": "65f000000000000000000001",
    "memberType": "USER",
    "memberStatus": "ACTIVE",
    "memberName": "alex",
    "memberPhone": "+15551234567",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

**Possible errors:**

- `400`: invalid/missing `memberType` branch, implementation message `SOMETHING_WENT_WRON`.
- `401`: bad password (`WRONG_PASSWORD`) or token-creation failure.
- `403`: member has `BLOCK` status (`BLOCKED_USER`).
- `404`: no matching account (`NO_MEMBER_NICK`).
- `500`: fallback error object.

**Frontend integration notes:** The access token is issued as a cookie, not a response field. Stores can log in regardless of status; inactive stores remain blocked from store-only operations until activated. User login rejects blocked and excludes deleted members.

### Endpoint: Member/store logout

- Feature: Member/store authentication
- Method: `POST`
- Route: `/logout`
- Authentication: Required `accessToken` cookie
- Role: Any authenticated member/store identity
- Path/query parameters: None
- Headers: Cookie is sent by the browser; no request body is required.

**Successful response:**

HTTP `200`:

```json
{ "logout": true }
```

**Possible errors:** Missing/invalid token returns `401` (ordinarily `{"code":401,"message":"NOT_AUTHENTICATED"}`). Unexpected controller errors use `500`.

**Frontend integration notes:** This clears the client cookie only; it does not revoke a copied JWT. The clear-cookie options specify `httpOnly: true` and path `/`, while the issuing cookie has `httpOnly: false` and does not set a path explicitly.

### Endpoint: Get current member/store detail

- Feature: Member/store profile
- Method: `GET`
- Route: `/detail`
- Authentication: Required `accessToken` cookie
- Role: Authenticated `USER` or `SHOP`; `ADMIN` is not handled by this service endpoint
- Path/query parameters: None
- Headers: Cookie required

**Successful response:** HTTP `200`, the raw member or store document (not wrapped). Password is excluded by schema selection. For a `USER`, fields include `_id`, `memberType`, `memberStatus`, `memberName`, `memberPhone`, optional `memberAddress`, `memberDesc`, `memberImage`, and timestamps. For a `SHOP`, fields include `_id`, `memberType`, `storeType`, `storeStatus`, `storeName`, `storePhone`, optional address/description/image, and `storePoints`.

**Possible errors:**

- `401`: missing/invalid token.
- `404`: no active member/store matching the token.
- `400`: unsupported `memberType`.
- `500`: fallback error object.

**Frontend integration notes:** Service lookup requires `ACTIVE` status for both types. It returns the raw persisted account object; there is no dedicated profile response DTO.

### Endpoint: Update current member/store profile

- Feature: Member/store profile and image upload
- Method: `POST`
- Route: `/update`
- Authentication: Required `accessToken` cookie
- Role: Authenticated `USER` or `SHOP`
- Path/query parameters: None
- Headers: Cookie required; `Content-Type: multipart/form-data` when uploading images. URL-encoded or JSON data can also reach the route if no file is being uploaded.

**Request body:**

```ts
type UserProfileUpdate = {
  memberName?: string;
  memberPhone?: string;
  memberAddress?: string;
  memberDesc?: string;
};

type StoreProfileUpdate = {
  storeName?: string;
  storePhone?: string;
  storeType?: StoreType;
  storeAddress?: string;
  storeDesc?: string;
};
```

Multipart file fields: `memberImage` (max one) or `storeImage` (max one). These files are separate from the text fields shown in the interfaces. Sending both produces a `400`. The controller applies only the image field matching the authenticated identity; it passes the body and selected image path to Mongoose. Mongoose update validators are enabled; there is no application-level whitelist/field validation.

**Successful response:** HTTP `200`, raw updated member or store document (not wrapped); password is ordinarily excluded.

**Possible errors:** `400` if both image fields are uploaded; `401` if unauthenticated; `304` with `UPDATE_FAILED` if no document was updated; Mongoose validation and other uncategorized errors are mapped to `500` by the controller. Custom errors normally serialize both `code` and `message`.

**Frontend integration notes:** Use multipart form data for file uploads; let the browser set the multipart boundary. The upload is saved before the service update and is not rolled back if the update fails.

### Endpoint: List stores

- Feature: Store discovery
- Method: `GET`
- Route: `/stores`
- Authentication: Not required
- Role: None
- Path/query parameters: None
- Headers: None

**Successful response:** HTTP `200`, raw array of all store documents returned by `find({ memberType: "SHOP" })`, including inactive stores. Password is excluded by schema selection. No pagination or sorting is applied.

```json
[
  {
    "_id": "65f000000000000000000002",
    "memberType": "SHOP",
    "storeType": "VEGETABLE_STORE",
    "storeStatus": "ACTIVE",
    "storeName": "Green Market",
    "storePhone": "+15550000000",
    "storePoints": 0
  }
]
```

**Possible errors:** `500` fallback. The `404` branch in the service is effectively not triggered by an empty Mongoose array.

**Frontend integration notes:** Filter inactive stores in the UI when appropriate; this endpoint itself does not filter them.

### Endpoint: List top stores

- Feature: Store discovery
- Method: `GET`
- Route: `/top-stores`
- Authentication: Not required
- Role: None
- Path/query parameters: None
- Headers: None

**Successful response:** HTTP `200`, array of active stores with `storePoints > 0`, sorted by points descending and limited to four. It is a raw array; no pagination metadata.

**Possible errors:** `500` fallback.

**Frontend integration notes:** A store with zero points is omitted, even if active.

## Product endpoints

### Endpoint: List public active products

- Feature: Product catalog
- Method: `GET`
- Route: `/product/all`
- Authentication: Not required
- Role: None
- Path parameters: None
- Query parameters:
  - `page`: numeric page index, 1-based; required in practice, not validated.
  - `limit`: numeric page size; required in practice, not validated.
  - `order`: sort field; required in practice, not validated. `productPrice` sorts ascending; other values sort descending by that field.
  - `productType`: optional `ProductType`.
  - `search`: optional search expression matched case-insensitively against `productName`.
  - `storeId`: optional 24-character hexadecimal MongoDB ObjectId; limits results to products belonging to that store.
- Headers: None

**Successful response:** HTTP `200`, raw array of active product documents matching the query. No wrapper, count, or pagination metadata. Products with a currently active, in-date linked coupon include `couponId` as the populated coupon summary (`discountType`, `discountValue`, `couponCode`, `couponName`, and `minimumOrderAmount`); otherwise it is `null`.

```json
[
  {
    "_id": "65f000000000000000000003",
    "productStatus": "ACTIVE",
    "productType": "VEGETABLE",
    "productName": "Carrots",
    "productPrice": 3.5,
    "productLeftCount": 20,
    "productUnit": "KG",
    "productImages": ["uploads/products/example.jpg"],
    "productViews": 0,
    "storeId": "65f000000000000000000002"
  }
]
```

**Possible errors:** An invalid `storeId` returns HTTP `400` with the standard `{ "code": 400, "message": "Provide a valid MongoDB ObjectId for storeId." }` shape. Other invalid query values are not consistently rejected; invalid regex input or MongoDB aggregation errors may be converted to the generic `500` response. No custom status validation is performed for `productType`.

**Frontend integration notes:** Send all three paging/sort parameters explicitly. The response has no total count. Use only expected sort fields from UI code even though the backend does not enforce a whitelist.

### List products for one public coupon

- Method: `GET`
- Route: `/coupon/:couponId/products`
- Authentication: Not required
- Query parameters: `page`, `limit`, `order`, and optional `search`; these follow `/product/all` pagination, sorting, and case-insensitive product-name search behavior.
- Response: HTTP `200`, raw array of active product documents, in the same shape as `/product/all` results. No wrapper, count, or pagination metadata.

The coupon ID must be a valid MongoDB ObjectId. The coupon must exist, be active, within its start/expiry dates, and below its global usage limit. Unknown coupons return `404`; coupons that exist but are inactive, expired, not yet active, or exhausted return `400`. Products are matched by `couponId` and the coupon's `storeId`, and only active products are returned. An empty result is an empty array. Linked coupon details use the same population as `/product/all`.

### Endpoint: Get one public product

- Feature: Product detail and view tracking
- Method: `GET`
- Route: `/product/:id`
- Authentication: Optional `accessToken` cookie
- Role: None; any valid member type can be recorded as a viewer
- Path parameters: `id` is the MongoDB product `_id`.
- Query parameters: None
- Headers: Cookie optional

**Successful response:** HTTP `200`, raw active product document (not wrapped). An authenticated request creates a unique view record per member/type/product/group; on the first successful insert, `productViews` is incremented and the updated product is returned. Duplicate views do not increment it. Anonymous requests do not create a view. A currently active, in-date linked coupon is populated as `couponId` with `discountType`, `discountValue`, `couponCode`, `couponName`, and `minimumOrderAmount`; otherwise `couponId` is `null`.

**Possible errors:** `404` when the product is absent or not `ACTIVE`; invalid IDs are not explicitly validated and can become `500` cast errors. A non-duplicate view-record database failure is mapped to `400` (`CREATE_FAILED`). Invalid JWTs are ignored by optional authentication. Other errors use the fallback `500`.

**Frontend integration notes:** Treat the response as a product object, not `{ product: ... }`. View tracking is a side effect only for valid authenticated cookies.

## Order endpoints

### Endpoint: Create order(s)

- Feature: Customer orders
- Method: `POST`
- Route: `/order/create`
- Authentication: Required `accessToken` cookie
- Role: `USER` only
- Path/query parameters: None
- Headers: Cookie required; `Content-Type: application/json`

**Request body:**

```ts
interface CreateOrderItem {
  productId: string; // MongoDB ObjectId
  itemQuantity: number; // finite and > 0
}

type CreateOrderRequest =
  | CreateOrderItem[]
  | {
      items: CreateOrderItem[];
      couponsByStore?: Record<string, string>;
    };
```

`itemPrice` and `orderId` may exist in the TypeScript service type but are derived/overwritten by the backend and should not be sent. Products must exist, be `ACTIVE`, have a finite positive price, and have enough `productLeftCount`. Every item is grouped by its product's store.

To apply coupons, send the same items in an object and provide at most one coupon code per store order:

```json
{
  "items": [
    { "productId": "65f000000000000000000003", "itemQuantity": 1 }
  ],
  "couponsByStore": {
    "65f000000000000000000002": "SAVE10"
  }
}
```

`couponsByStore` is optional; the legacy array request remains valid and creates orders without coupons. The backend derives each item's store and price, and verifies that the coupon belongs to the store ID used as its map key. Each resulting order can have at most one coupon. Coupons are checked for active status, date range, minimum pre-discount item subtotal, global usage limit, and prior use by the authenticated customer. A customer can redeem a coupon only once. The server calculates the discount; any client-provided totals or discounts are ignored.

**Successful response:** HTTP `200`:

```json
{
  "result": [
    {
      "_id": "65f000000000000000000004",
      "orderSubtotal": 8.5,
      "orderDiscount": 0,
      "orderTotal": 13.5,
      "orderDelivery": 5,
      "orderStatus": "PAUSE",
      "storeOrderStatus": "PAUSE",
      "memberId": "65f000000000000000000001",
      "storeId": "65f000000000000000000002"
    }
  ]
}
```

One order document is created per store represented in the submitted items. Delivery is `5` when that store's item subtotal is `<= 50`, otherwise `0`; exactly `50` still incurs the fee. The response contains order documents, not the created order-item documents. Product stock is not decremented by this implementation.

Percentage and fixed discounts apply to the item's subtotal (fixed discounts are capped at that subtotal); free-shipping discounts equal the calculated delivery fee. Delivery is calculated using the existing pre-discount subtotal rule. `orderTotal` is subtotal minus discount plus delivery. Coupon redemption and order creation run in one MongoDB transaction, so the MongoDB deployment must support transactions (replica set or sharded cluster).

**Possible errors:** `401` unauthenticated; `403` for non-USER; `400` for invalid cart data, unavailable/wrong-store/expired coupon, unmet minimum, exhausted global limit, prior customer use, or create failure; `500` fallback where not mapped.

**Frontend integration notes:** Submit an array for checkout without coupons, or the object form when applying coupons. Prices and discounts are re-read/calculated by the backend. Multi-store carts produce separate orders and may use a different coupon for each store order.

### Endpoint: List my orders

- Feature: Customer orders
- Method: `GET`
- Route: `/order/all`
- Authentication: Required `accessToken` cookie
- Role: `USER` only
- Path parameters: None
- Query parameters:
  - `page`: required positive integer.
  - `limit`: required positive integer.
  - `orderStatus`: optional `OrderStatus`.
- Headers: Cookie required

**Successful response:** HTTP `200`, array of matching order aggregation results, sorted by `updatedAt` descending and paginated. Each order includes its `orderItems` array and `productData` array from aggregation lookups. There is no total count.

**Possible errors:** `401` unauthenticated; `403` for non-USER; `400` for invalid page/limit or invalid status (`INVALID_ORDER_INQUIRY`); `500` fallback.

**Frontend integration notes:** The service does not populate a store document here; use the returned `storeId` as an ID unless another API lookup is made. Do not assume pagination metadata is included.

### Endpoint: Update my order status

- Feature: Customer orders
- Method: `POST`
- Route: `/order/update`
- Authentication: Required `accessToken` cookie
- Role: `USER` only
- Path/query parameters: None
- Headers: Cookie required; `Content-Type: application/json`

**Request body:**

```ts
interface UpdateOrderRequest {
  orderId: string; // valid MongoDB ObjectId
  orderStatus: OrderStatus; // PAUSE | PROCESS | FINISH | DELETE
}
```

**Successful response:** HTTP `200`, the updated raw order document (not wrapped).

**Possible errors:** `401` unauthenticated; `403` for non-USER; `400` invalid ID/status (`UPDATE_FAILED`); `404` when no order belongs to this user with that ID; `500` fallback.

**Frontend integration notes:** Ownership is enforced in the database query. The endpoint accepts every enum status; transition rules are not implemented.

### Endpoint: List orders for current store

- Feature: Store order management
- Method: `GET`
- Route: `/storeOrder/all`
- Authentication: Required `accessToken` cookie
- Role: `SHOP` with store status `ACTIVE`
- Path/query parameters: None
- Headers: Cookie required

**Successful response:** HTTP `200`, an array of all orders for the authenticated store, newest first. Each order includes a populated `memberId` with only `memberName`, `memberPhone`, and `memberAddress`, plus `orderItems` and matching `productData` arrays. No pagination.

**Possible errors:** `401` unauthenticated; `403` for non-store or inactive store; `500` fallback.

**Frontend integration notes:** The member field is a selected populated object rather than the member ID. This is the only order listing endpoint with this particular population shape.

### Endpoint: Update store order status

- Feature: Store order management
- Method: `POST`
- Route: `/storeOrder/update/:id`
- Authentication: Required `accessToken` cookie
- Role: `SHOP` with store status `ACTIVE`
- Path parameters: `id` is the order `_id`.
- Query parameters: None
- Headers: Cookie required; `Content-Type: application/json`

**Request body:**

```ts
interface UpdateStoreOrderRequest {
  storeOrderStatus: StoreOrderStatus; // PAUSE | PROCESS | FINISH | DELETE
}
```

**Successful response:** HTTP `200`:

```json
{ "order": { "_id": "65f000000000000000000004", "storeOrderStatus": "PROCESS" } }
```

The actual `order` value is the updated order document, with its normal persisted fields.

**Possible errors:** `401` unauthenticated; `403` wrong role/inactive store; `400` invalid ID/status (`UPDATE_FAILED`); `404` if no such order belongs to the store; `500` fallback.

**Frontend integration notes:** The store ownership constraint is applied in the update query. No order-state transition policy is enforced.

## Store product endpoints

### Endpoint: List current store products

- Feature: Store product management
- Method: `GET`
- Route: `/storeProduct/all`
- Authentication: Required `accessToken` cookie
- Role: `SHOP` with store status `ACTIVE`
- Path/query parameters: None
- Headers: Cookie required

**Successful response:** HTTP `200`, raw array of all products whose `storeId` is the authenticated store ID, including any product status. The `couponId` field is populated with coupon discount details when the linked coupon is currently active and in date.

**Possible errors:** `401` unauthenticated; `403` wrong role/inactive store; `500` fallback.

**Frontend integration notes:** Do not expect `{ products: [...] }`; the route returns the array directly.

### Endpoint: Create store product

- Feature: Store product management and image upload
- Method: `POST`
- Route: `/storeProduct/create`
- Authentication: Required `accessToken` cookie
- Role: `SHOP` with store status `ACTIVE`
- Path/query parameters: None
- Headers: Cookie required; `Content-Type: multipart/form-data`.

**Request body:**

```ts
interface CreateStoreProductFields {
  productType: ProductType;
  productName: string;
  productPrice: number;
  productLeftCount: number;
  productUnit?: ProductUnit; // defaults to KG
  productDesc?: string;
  productStatus?: ProductStatus; // schema default PAUSE
  couponId?: string | null; // optional coupon belonging to this store; null/empty clears it
  // storeId is taken from authenticated identity, not trusted from the body
}
```

Attach one to five image files under the multipart field name `productImages`. The uploaded file paths replace any body `productImages` value. Mongoose requires `productType`, `productName`, `productPrice`, `productLeftCount`, and `storeId`; schema enums are checked, but no business range checks on price/count are defined here.

**Successful response:** HTTP `201`:

```json
{ "product": { "_id": "65f000000000000000000003", "productType": "VEGETABLE", "productName": "Carrots", "productPrice": 3.5, "productLeftCount": 20, "productUnit": "KG", "productStatus": "PAUSE", "productImages": ["uploads/products/example.jpg"], "productViews": 0, "storeId": "65f000000000000000000002" } }
```

**Possible errors:** `401` unauthenticated; `403` wrong role/inactive store; `400` no files (`CREATE_FAILED`) or Mongoose/create failure; Multer errors before controller execution may be Express-default responses; `500` fallback.

**Frontend integration notes:** The active store ID is taken from the JWT identity and cannot be selected by the client through `storeId`. A missing image is explicitly rejected even though the database schema defaults `productImages` to an empty array.

### Endpoint: Update current store product

- Feature: Store product management
- Method: `POST`
- Route: `/storeProduct/update/:id`
- Authentication: Required `accessToken` cookie
- Role: `SHOP` with store status `ACTIVE`
- Path parameters: `id` is the product `_id`.
- Query parameters: None
- Headers: Cookie required; JSON body

**Request body:**

```ts
interface UpdateStoreProductRequest {
  productName?: string;
  productPrice?: number;
  productLeftCount?: number;
  productDesc?: string;
  productStatus?: ProductStatus;
}
```

At least one field must be provided. `couponId` may be set to an active coupon owned by this store, or null/empty to clear it. `productType`, `productUnit`, `productImages`, `productViews`, and `storeId` are not copied from this route's request body.

**Successful response:** HTTP `200`, `{"product": <updated product document>}`.

**Possible errors:** `401` unauthenticated; `403` wrong role/inactive store; `400` empty update (`UPDATE_FAILED`); `404` product not found/owned by this store; Mongoose validation failures and invalid-ID cast errors can surface as generic `500`.

**Frontend integration notes:** The backend scopes update by both product ID and authenticated store ID.

## Store coupon endpoints

All coupon management routes require the `accessToken` cookie and an active `SHOP` account. The store ID is taken from the authenticated identity; body-supplied store IDs are ignored. Admin routes cannot create or manage coupons.

### Create coupon

- Method: `POST`
- Route: `/storeCoupon/create`
- Content type: `multipart/form-data`
- Response: HTTP `201`, `{ "coupon": <coupon document> }`

Required fields: `couponName`, `couponCode`, `discountType`, `discountValue`, `minimumOrderAmount`, `startDate`, `expiryDate`, and `usageLimit`. Exactly five image files must be uploaded using the `couponImage` field. Optional `couponDesc` describes the coupon. Supported discount types are `FIXED`, `PERCENTAGE`, and `FREE_SHIPPING`; free-shipping coupons use `discountValue: 0`. Coupons are created as `ACTIVE` with `usageCount: 0`.

Codes are trimmed and stored uppercase, and must be unique within the issuing store. Usage limits are global across customers. The same customer may redeem a given coupon only once.

The schema declares unique indexes for `{ storeId, couponCode }` and `{ couponId, memberId }`; ensure these indexes are built in MongoDB before accepting coupon redemptions.

### Public coupon list

- Method: `GET`
- Route: `/coupon/all`
- Authentication: Not required
- Response: HTTP `200`, raw array of coupons from all stores that are `ACTIVE`, within their start/expiry dates, and have not reached their global usage limit, sorted newest first.

The public response omits `usageCount` and returns coupon image paths as public `/uploads/...` paths, not server filesystem paths. It does not check whether the requesting customer has already used a coupon; checkout remains responsible for that customer-specific validation before applying a coupon.

### Get one public coupon by ID

- Method: `GET`
- Route: `/coupon/:couponId`
- Authentication: Not required
- Response: HTTP `200`, one raw coupon object in the same public shape as an item in `/coupon/all`.

The ID must be a valid MongoDB ObjectId. The endpoint applies the same public eligibility rules as `/coupon/all`: the coupon must be active, within its start/expiry dates, and below its global usage limit. It omits `usageCount` and returns public `/uploads/...` image paths. Invalid IDs and coupons that do not exist or are not publicly eligible return HTTP `404`.

### List store coupons

- `GET /storeCoupon/all` returns a raw array of coupons belonging to the authenticated store, including inactive coupons.

This route requires an active store account.

### Update coupon

- Method: `POST`
- Route: `/storeCoupon/edit/:id`
- Content type: `multipart/form-data` or JSON
- Response: HTTP `200`, `{ "coupon": <updated coupon document> }`

Send one or more coupon fields. The store ID and usage count cannot be changed through this endpoint. A new `usageLimit` cannot be lower than the coupon's existing `usageCount`. Optional new images replace the current image list.

To deactivate, send `couponStatus: INACTIVE` to the same endpoint. Deactivation is permanent; `ACTIVE` is rejected and an inactive coupon cannot be edited or reactivated. A deactivated coupon remains visible in the store's coupon list, but cannot be applied to checkout.

All coupon operations are scoped by both coupon ID and the authenticated store ID. Invalid input returns `400`; coupons outside the store's ownership return `404`.

## Admin routes (server-rendered web application)

These are real registered routes but most are HTML pages/form workflows, not JSON APIs. The React application should not treat them as its member-facing API. Admin session authentication is described above.

### Endpoint: Admin landing page

- Feature: Admin dashboard
- Method: `GET`
- Route: `/admin/`
- Authentication: Not required
- Role: None
- Parameters/headers: None

**Successful response:** HTTP `200`, rendered EJS HTML showing product/user/store counts. If count queries fail, the handler renders the page with zero counts.

**Possible errors:** An outer synchronous failure is logged without a reliable response path; query failures are caught and rendered as zero counts.

**Frontend integration notes:** This route is an admin web page, not JSON.

### Endpoint: Admin signup page

- Feature: Admin account setup
- Method: `GET`
- Route: `/admin/signup`
- Authentication: Not required
- Role: None
- Parameters/headers: None

**Successful response:** HTTP `200`, rendered EJS signup form.

**Possible errors:** Rendering errors are logged by the controller; no consistent JSON error response is defined.

**Frontend integration notes:** Existing flow is HTML form based, not a React JSON endpoint.

### Endpoint: Process admin signup

- Feature: Admin account setup
- Method: `POST`
- Route: `/admin/signup`
- Authentication: Not required
- Role: No route guard. The service only rejects signup if an `ADMIN` member already exists.
- Parameters: None
- Headers: `multipart/form-data`; one required file field `memberImage`.

**Request body:**

```ts
interface AdminSignupForm {
  memberName: string;
  memberPhone: string;
  memberPassword: string;
  memberImage: File; // multipart field
}
```

The controller forces `memberType: "ADMIN"` and the member service hashes the password. Admin creation also requires a member profile image at the route.

**Successful response:** Session is set and saved, then the response redirects to relative location `product/all` (intended admin product page). This is not JSON.

**Possible errors:** Missing image and account creation failures are caught and rendered as an HTML `<script>alert(...)</script>` response; status is not explicitly changed in the catch handler. The first-admin restriction checks for an existing admin, but there is no admin authentication gate on this route.

**Frontend integration notes:** Not suitable as a normal React JSON signup contract. Existing page uses browser form submission and admin session cookies.

### Endpoint: Admin login page

- Feature: Admin authentication
- Method: `GET`
- Route: `/admin/login`
- Authentication: Not required
- Role: None
- Parameters/headers: None

**Successful response:** HTTP `200`, rendered EJS login form.

**Possible errors:** Rendering errors are logged; no consistent JSON response.

### Endpoint: Process admin login

- Feature: Admin authentication
- Method: `POST`
- Route: `/admin/login`
- Authentication: Not required
- Role: Login service checks account name/password but does not require `ADMIN`.
- Path/query parameters: None
- Headers: URL-encoded form or JSON accepted by global parsers; existing form posts URL-encoded.

**Request body:**

```ts
interface AdminLoginRequest {
  memberName: string;
  memberPassword: string;
}
```

**Successful response:** Session is set and saved; response redirects to relative location `product/all`. This is not JSON. Protected admin pages subsequently check the session member type.

**Possible errors:** The controller returns HTML script/alert content, normally with the default success status, and redirects the browser to `/admin/login` via JavaScript. No stable JSON error contract exists.

**Frontend integration notes:** A non-admin account can pass the credential check and get a session, but cannot pass `verifyAdmin`.

### Endpoint: Admin logout

- Feature: Admin authentication
- Method: `GET`
- Route: `/admin/logout`
- Authentication: No explicit guard
- Role: None
- Parameters/headers: None

**Successful response:** Destroys the session and redirects to `/admin`.

**Possible errors:** The catch handler also redirects to `/admin`; callback errors are not checked.

**Frontend integration notes:** This is a browser navigation endpoint and uses session auth, not `accessToken`.

### Endpoint: Check admin session

- Feature: Admin authentication
- Method: `GET`
- Route: `/admin/check-me`
- Authentication: No explicit guard
- Role: None
- Parameters/headers: None

**Successful response:** Text containing a `<script>alert("<memberName>")</script>` if a session member exists; otherwise a script alerting `NOT_AUTHENTICATED`. It does not return a JSON session object.

**Possible errors:** Catch handler calls `res.send(err)`; response shape is not a defined API contract.

**Frontend integration notes:** Not a JSON current-user endpoint.

### Endpoint: Admin product catalog

- Feature: Admin product management
- Method: `GET`
- Route: `/admin/product/all`
- Authentication: Admin session required
- Role: `ADMIN`
- Parameters/headers: None

**Successful response:** HTTP `200`, rendered EJS products page. Product rows include store name from a populated `storeId`; the edit form receives active, in-date coupons that have remaining uses.

**Possible errors:** Non-admin receives HTML alert/redirect from the guard; controller failures generally return JSON error objects.

**Frontend integration notes:** Not a JSON listing API; it lists all statuses, unlike public `/product/all`.

### Endpoint: Admin update product

- Feature: Admin product management
- Method: `POST`
- Route: `/admin/product/:id`
- Authentication: Admin session required
- Role: `ADMIN`
- Path parameters: `id` product `_id`.
- Query parameters: None
- Headers: JSON or URL-encoded body. Existing admin UI sends JSON.

**Request body:** Send one or more supported product fields:

```ts
interface AdminProductUpdateRequest {
  productStatus?: ProductStatus;
  productName?: string;
  productPrice?: number;
  productLeftCount?: number;
  productDesc?: string;
  couponId?: string | null;
}
```

Price and stock must be nonnegative numbers; the product name must not be blank. Send `couponId: null` or an empty value to clear the coupon. A selected coupon must be active, in date, and belong to the product's store. The admin UI edits name, price, stock, description, and coupon assignment in one form; status can also be updated from its row selector.

**Successful response:** HTTP `200`, `{"data": <updated product document>}`.

**Possible errors:** Non-admin receives HTML alert/redirect; invalid IDs or values and wrong-store/unavailable coupons return `400`; missing products return `404`; uncategorized errors return `500`.

**Frontend integration notes:** Admin edits use the same endpoint as the status selector. Only the documented fields are updated, and Mongoose update validators are enabled.

### Endpoint: Admin coupon listing

- Feature: Admin coupon management
- Method: `GET`
- Route: `/admin/coupon/all`
- Authentication: Admin session required
- Role: `ADMIN`

**Successful response:** HTTP `200`, rendered EJS coupons page containing coupons from all stores, including inactive coupons. The page has status and text search filters.

### Endpoint: Admin update coupon

- Feature: Admin coupon management
- Method: `POST`
- Route: `/admin/coupon/:id`
- Authentication: Admin session required
- Role: `ADMIN`
- Path parameter: `id` coupon `_id`.

**Request body:** Supported fields are `couponName`, `couponDesc`, `couponCode`, `discountType`, `discountValue`, `minimumOrderAmount`, `startDate`, `expiryDate`, `usageLimit`, and `couponStatus`. Coupon edits preserve the current images, store, and usage count. `couponStatus: INACTIVE` permanently deactivates an active coupon; inactive coupons cannot be edited or reactivated. The usage limit cannot be set below the current usage count.

**Successful response:** HTTP `200`, `{ "coupon": <updated coupon document> }`.

**Possible errors:** Non-admin receives HTML alert/redirect; invalid input or duplicate store coupon code returns `400`; missing coupons return `404`; uncategorized errors return `500`.

### Endpoint: Admin user listing

- Feature: Admin member management
- Method: `GET`
- Route: `/admin/user/all`
- Authentication: Admin session required
- Role: `ADMIN`
- Parameters/headers: None

**Successful response:** HTTP `200`, rendered EJS page listing members with `memberType: "USER"`. It is not JSON.

**Possible errors:** Non-admin receives HTML alert/redirect; controller/service failures redirect to `/admin/login`.

### Endpoint: Admin update user

- Feature: Admin member management
- Method: `POST`
- Route: `/admin/user/edit`
- Authentication: Admin session required
- Role: `ADMIN`
- Parameters: None
- Headers: JSON or URL-encoded body; existing UI sends JSON.

**Request body:**

```ts
interface AdminUpdateUserRequest {
  _id: string;
  memberStatus?: MemberStatus;
  memberName?: string;
  memberPhone?: string;
  memberPassword?: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: string;
}
```

The existing UI sends `{ _id, memberStatus }`. The service accepts the broader set shown above and runs Mongoose update validators. It does not hash a `memberPassword` supplied to this update operation; do not use that field as a password-change flow.

**Successful response:** HTTP `200`, `{"data": <updated member document>}`.

**Possible errors:** Non-admin receives HTML alert/redirect; no matching user maps to `304` (`UPDATE_FAILED`); validation/duplicate/other uncategorized failures may map to `500`.

**Frontend integration notes:** Restrict the UI to the intended status update unless there is a verified administrative requirement for other fields.

### Endpoint: Admin store listing

- Feature: Admin store management
- Method: `GET`
- Route: `/admin/store/all`
- Authentication: Admin session required
- Role: `ADMIN`
- Parameters/headers: None

**Successful response:** HTTP `200`, rendered EJS page listing all store documents. Not JSON.

**Possible errors:** Non-admin receives HTML alert/redirect; controller/service failures redirect to `/admin/login`.

### Endpoint: Admin update store

- Feature: Admin store management
- Method: `POST`
- Route: `/admin/store/edit`
- Authentication: Admin session required
- Role: `ADMIN`
- Parameters: None
- Headers: JSON or URL-encoded body; existing UI sends JSON.

**Request body:**

```ts
interface AdminUpdateStoreRequest {
  _id: string;
  storeStatus?: StoreStatus;
}
```

The controller passes only `storeStatus` to the update service.

**Successful response:** HTTP `200`, `{"data": <updated store document>}`.

**Possible errors:** Non-admin receives HTML alert/redirect; no matching store maps to `304` (`UPDATE_FAILED`); uncategorized errors return the generic `500`.

**Frontend integration notes:** Existing UI only changes active/inactive status.

## Implemented and unverified behavior

- Implemented: member/store signup and login, JWT cookie auth, profile reads/updates, public store/product listings, product view tracking, customer orders, active-store product and order management, and EJS admin pages/actions.
- Partially implemented/limited: admin endpoints are form/session/HTML oriented and are not a React JSON API; product list/order list pagination has no totals; uploads have no MIME/size policy; account update flows are not a general validated DTO API.
- Not present in the inspected implementation: password recovery/reset, refresh-token endpoint, dedicated JSON current-user endpoint for admins, public store detail endpoint, cart persistence endpoint, payment integration, order cancellation/transition policy, inventory decrement on order creation, and configured Swagger/OpenAPI.
- Not verified in the current backend implementation: a production deployment URL, intended external frontend origin/CORS policy, and any unlisted infrastructure behavior outside this source tree.
