# FarmBox Backend: React Integration Guide

This guide contains the backend facts a React frontend needs to integrate correctly. It describes the implemented contract, not a proposed API. The backend is an Express/MongoDB application; the admin pages are server-rendered and are not the React API.

## 1. Connect the React app

### Base URL

- Member/store routes are mounted at the backend root; there is no `/api` prefix.
- The backend defaults to `http://localhost:3004`. The deployed production URL is **Not verified in the current backend implementation.**
- Put the chosen public backend origin in the React app's environment configuration (for example, `VITE_API_BASE_URL` when using Vite). Never put backend secrets in React environment variables.
- The backend does not enable CORS. A separate React origin cannot currently rely on browser requests working, even with credentials enabled. For local development, proxy API requests through the React dev server; for deployment, use a same-origin reverse proxy or deliberately configure and verify backend CORS and cookie settings.
- Backend `PORT` is uppercase; the local ignored environment file's `Port` key is not read by the server.

### Cookies and authentication

- Signup/login set a signed JWT in the `accessToken` cookie. The cookie contains the identity; there is no token field in the JSON response.
- Send browser requests with `credentials: "include"` (Axios: `withCredentials: true`) so the browser sends/accepts cookies.
- Do **not** send `Authorization: Bearer ...`; protected member/store routes only inspect the `accessToken` cookie.
- Cookie lifetime defaults to 24 hours. Cookie options in the backend are `sameSite: "lax"`, `httpOnly: false`, and `secure` only in production.
- `POST /logout` clears the cookie in the browser. The JWT is not revoked server-side.
- Admin uses a different MongoDB-backed session cookie and HTML login flow. Do not use `/admin/*` as the React app's JSON API.

### Minimal fetch helper

The example below assumes Vite; use your React toolchain's public environment-variable syntax if you use something else. Set the base URL to an origin without a trailing slash.

```ts
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`API request failed with status ${status}`);
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const isFormData = init.body instanceof FormData;
  const headers = new Headers(init.headers);
  if (init.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    throw new ApiError(response.status, payload);
  }
  return payload as T;
}
```

For JSON requests, pass `body: JSON.stringify(value)`. For file uploads, pass `FormData` and do not manually set its `Content-Type`; the browser must add the multipart boundary. The helper does not make cross-origin requests work without backend CORS/proxy configuration.

## 2. React-facing route reference

All paths below are relative to the backend origin. Authentication is the `accessToken` cookie unless marked public/optional. Error responses and validation are not uniform; see [Errors and frontend handling](#6-errors-and-frontend-handling).

### Wire enum values

These are frontend-side representations of the backend's string enum values. They are not imported from the backend. `MemberType.USER` serializes to the JSON string `"USER"`.

```ts
enum MemberType {
  USER = "USER",
  SHOP = "SHOP",
  ADMIN = "ADMIN",
}

enum MemberStatus {
  ACTIVE = "ACTIVE",
  BLOCK = "BLOCK",
  DELETE = "DELETE",
}

enum StoreStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

enum StoreType {
  FRUIT_STORE = "FRUIT_STORE",
  VEGETABLE_STORE = "VEGETABLE_STORE",
  MEAT_STORE = "MEAT_STORE",
  DAIRY_STORE = "DAIRY_STORE",
  BREAD_STORE = "BREAD_STORE",
}

enum ProductType {
  VEGETABLE = "VEGETABLE",
  FRUIT = "FRUIT",
  MEAT = "MEAT",
  DAIRY = "DAIRY",
  BREAD = "BREAD",
}

enum ProductUnit {
  KG = "KG",
  GRAM = "GRAM",
  LITER = "LITER",
  ML = "ML",
  PIECE = "PIECE",
  BOX = "BOX",
}

enum ProductStatus {
  ACTIVE = "ACTIVE",
  PAUSE = "PAUSE",
  SOLD_OUT = "SOLD_OUT",
}

enum OrderStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  FINISH = "FINISH",
  DELETE = "DELETE",
}

enum StoreOrderStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  FINISH = "FINISH",
  DELETE = "DELETE",
}
```

### Account and profile

| Method and route | Auth | Request | Success |
|---|---|---|---|
| `POST /signup` | Public | JSON user or shop signup; shapes below | `200 { member }`, sets cookie |
| `POST /login` | Public | JSON user or shop login; shapes below | `200 { member }`, sets cookie |
| `POST /logout` | Required | No body | `200 { "logout": true }` |
| `GET /detail` | Required | No body | `200` raw current user/store |
| `POST /update` | Required | Multipart profile fields/files below | `200` raw updated user/store |

#### Signup and login

The field names and account type values are exact and case-sensitive:

```ts
type UserSignup = {
  memberType: MemberType.USER;
  memberName: string;
  memberPhone: string;
  memberPassword: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: string;
};

type StoreSignup = {
  memberType: MemberType.SHOP;
  storeName: string;
  storePhone: string;
  storePassword: string;
  storeType: StoreType;
  storeAddress?: string;
  storeDesc?: string;
  storeImage?: string;
};

type SignupRequest = UserSignup | StoreSignup;

type LoginRequest =
  | {
      memberType: MemberType.USER;
      memberName: string;
      memberPassword: string;
    }
  | {
      memberType: MemberType.SHOP;
      storeName: string;
      storePassword: string;
    };

interface UserAccount {
  _id: string;
  memberType: MemberType.USER;
  memberStatus: MemberStatus;
  memberName: string;
  memberPhone: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: string;
  memberPassword?: string; // Signup may return an empty string; never store it.
  createdAt?: string;
  updatedAt?: string;
}

interface StoreAccount {
  _id: string;
  memberType: MemberType.SHOP;
  storeType?: StoreType;
  storeStatus?: StoreStatus;
  storeName: string;
  storePhone: string;
  storeAddress?: string;
  storeDesc?: string;
  storeImage?: string;
  storePoints: number;
  storePassword?: string; // Signup may return an empty string; never store it.
  createdAt?: string;
  updatedAt?: string;
}

interface Product {
  _id: string;
  storeId: string;
  productStatus: ProductStatus;
  productType: ProductType;
  productName: string;
  productPrice: number;
  productLeftCount: number;
  productUnit: ProductUnit;
  productDesc?: string;
  productImages: string[];
  productViews: number;
  createdAt?: string;
  updatedAt?: string;
}

interface OrderItem {
  _id?: string;
  itemQuantity: number;
  itemPrice: number;
  orderId?: string;
  productId?: string;
  createdAt?: string;
  updatedAt?: string;
}

type StoreOrderMember = Pick<
  UserAccount,
  "memberName" | "memberPhone" | "memberAddress"
> & { _id: string };

interface Order {
  _id: string;
  orderTotal: number;
  orderDelivery: number;
  orderStatus: OrderStatus;
  storeOrderStatus: StoreOrderStatus;
  memberId: string | StoreOrderMember;
  storeId: string;
  orderItems?: OrderItem[];
  productData?: Product[];
  createdAt?: string;
  updatedAt?: string;
}

interface CreateOrderItem {
  productId: string;
  itemQuantity: number;
}

type CreateOrderRequest = CreateOrderItem[];

interface UpdateOrderRequest {
  orderId: string;
  orderStatus: OrderStatus;
}

interface UpdateStoreOrderRequest {
  storeOrderStatus: StoreOrderStatus;
}
```

Example:

```ts
const result = await apiFetch<{ member: UserAccount | StoreAccount }>("/login", {
  method: "POST",
  body: JSON.stringify({
    memberType: MemberType.USER,
    memberName: "alex",
    memberPassword: password,
  }),
});
```

`UserAccount` fields include `_id`, `memberType`, `memberStatus`, `memberName`, `memberPhone`, optional `memberAddress`, `memberDesc`, `memberImage`, and timestamps. `StoreAccount` uses `storeName`, `storeType`, `storeStatus`, `storePhone`, optional address/description/image, `storePoints`, and timestamps. Passwords are not returned by login; signup may return the corresponding password field as an empty string. Do not display or persist it.

These frontend types narrow the signup flow to the intended `USER` and `SHOP` values. The backend's `SignupInput` uses the broader `MemberType` enum and TypeScript types do not validate requests at runtime. Admin accounts belong to the separate admin workflow. The store schema defaults an omitted `storeStatus` to `INACTIVE`; use the returned status as the source of truth because the endpoint does not whitelist request fields. User login rejects blocked accounts; deleted users are excluded from login.

Store login succeeds for both active and inactive stores. Inactive stores still cannot use store-only routes until an administrator activates them.

The signup route does not use Multer: `memberImage` and `storeImage` in its TypeScript input are strings, not uploaded files. The React client cannot use that route to upload a local image file.

#### Profile updates

`POST /update` accepts text fields for the authenticated account type:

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

If updating an image, append exactly one matching file field to `FormData`: `memberImage` for a user or `storeImage` for a store. Each allows at most one file; sending both is rejected. The selected file is saved before the profile update, so an unsuccessful profile update may leave an unused uploaded file.

### Store discovery

| Method and route | Auth | Success |
|---|---|---|
| `GET /stores` | Public | Raw array of stores, including inactive stores |
| `GET /top-stores` | Public | Raw array of up to four active stores with positive points, ordered by points descending |

Neither endpoint paginates. `/stores` does not filter inactive stores; check `storeStatus` before offering a store as orderable.

### Product discovery

| Method and route | Auth | Request | Success |
|---|---|---|---|
| `GET /product/all` | Public | Query described below | Raw array of active products |
| `GET /product/:id` | Optional cookie | MongoDB product ID in path | Raw active product |

Product fields include `_id`, `productStatus`, `productType`, `productName`, `productPrice`, `productLeftCount`, `productUnit`, `productDesc`, `productImages`, `productViews`, `storeId`, and timestamps. Their types are defined in the [wire enum values](#wire-enum-values) section.

`GET /product/all` accepts:

| Query key | Frontend usage |
|---|---|
| `page` | Required for meaningful paging; 1-based numeric value |
| `limit` | Required for meaningful paging; numeric page size |
| `order` | Required for meaningful results; `productPrice` sorts ascending. Other strings sort descending by that field. |
| `productType` | Optional product type enum |
| `search` | Optional name search |

Example: `/product/all?page=1&limit=20&order=productPrice&productType=VEGETABLE&search=carrot`. Results are a plain array with **no** total or pagination metadata. Only active products are returned. The backend does not validate query parameters consistently, so send supported values.

The search value is inserted into a case-insensitive regular expression without escaping. Treat it as a product-name search, not a literal-substring guarantee.

When a valid member cookie is included on `GET /product/:id`, the backend records the first view for that member/product and increments `productViews`. Anonymous requests still read active products, but do not record a view. An invalid optional cookie does not prevent the product read.

### Customer orders

| Method and route | Auth | Request | Success |
|---|---|---|---|
| `POST /order/create` | `USER` only | JSON `CreateOrderRequest` | `200 { result: Order[] }` |
| `GET /order/all` | `USER` only | `page`, `limit`, optional `orderStatus` | Raw array of orders with `orderItems` and `productData` |
| `POST /order/update` | `USER` only | JSON `UpdateOrderRequest` | Raw updated order |

`itemQuantity` must be a positive finite number. Send MongoDB product IDs. Do not send a price as authoritative: the backend looks up active products and uses current backend prices. One submitted cart may result in several orders, one per store. Delivery costs `5` when a store subtotal is at most `50`; it is free only when the subtotal is greater than `50`. The backend checks available count but does not decrement product inventory when creating orders.

`GET /order/all` requires positive integer `page` and `limit`. `orderStatus` may be `PAUSE`, `PROCESS`, `FINISH`, or `DELETE`. It returns an array with no total count. `orderStatus` and `storeOrderStatus` share those enum values, but are separate fields.

Order fields include `_id`, `orderTotal`, `orderDelivery`, `orderStatus`, `storeOrderStatus`, `memberId`, `storeId`, and timestamps. Customer history adds `orderItems` and `productData` arrays. Store orders have a different populated member shape, described below.

The backend has no persistent cart, payment flow, stock decrement, cancellation-specific endpoint, or enforced status-transition rules. Do not imply those are supported in React.

### Store account operations

Only authenticated `SHOP` accounts whose store status is `ACTIVE` can use these routes:

| Method and route | Request | Success |
|---|---|---|
| `GET /storeOrder/all` | None | Raw array of this store's orders |
| `POST /storeOrder/update/:id` | `{ storeOrderStatus }` | `{ order }` |
| `GET /storeProduct/all` | None | Raw array of this store's products |
| `POST /storeProduct/create` | Multipart fields and files below | `201 { product }` |
| `POST /storeProduct/update/:id` | Partial product fields below | `{ product }` |

`GET /storeOrder/all` returns all store orders, newest first. Each order has `memberId` populated with only `memberName`, `memberPhone`, and `memberAddress`, plus `orderItems` and `productData`. Store product and order lists are unpaginated.

For `POST /storeOrder/update/:id`, send a JSON `UpdateStoreOrderRequest`. `storeOrderStatus` must be a `StoreOrderStatus` value. The store can only update orders belonging to it.

For `POST /storeProduct/create`, use these `FormData` text fields:

```ts
interface CreateStoreProductFields {
  productType: ProductType;
  productName: string;
  productPrice: string;
  productLeftCount: string;
  productUnit?: ProductUnit;
  productDesc?: string;
  productStatus?: ProductStatus;
}
```

Append 1–5 image files using the exact field name `productImages`. Browser `FormData` values are sent as strings; the backend relies on Mongoose casting for numeric fields. The store ID is taken from the authenticated account, not selected in the form. New products default to `PAUSE` unless a status is supplied. The uploader does not enforce MIME type or file-size limits; add client-side checks for usability, but do not treat them as server-side validation.

For `POST /storeProduct/update/:id`, the JSON body can contain any non-empty subset of:

```ts
interface UpdateStoreProductRequest {
  productName?: string;
  productPrice?: number;
  productLeftCount?: number;
  productDesc?: string;
  productStatus?: ProductStatus;
}
```

The route does not update images, unit, type, or owning store. It scopes the update to the authenticated store. In JSON requests, send numeric fields as numbers.

### Image URLs

Images are served under the backend's `/uploads` path. Stored values commonly look like `uploads/products/<filename>` or `uploads/members/<filename>`. Convert to a URL by removing a leading `./` or `/`, then joining that stored path to the backend origin as an absolute path. For example, `uploads/products/a.jpg` becomes `https://backend.example/uploads/products/a.jpg`; do not prepend another `/uploads` segment to a value that already includes `uploads/`.

## 3. Response and data conventions

- MongoDB `_id` and reference IDs arrive as JSON strings.
- Many endpoints return raw objects/arrays. The wrapped response keys are route-specific: `member`, `result`, `order`, or `product`. Follow the endpoint table rather than expecting a universal `{ data }` shape.
- `createdAt`/`updatedAt` are present on persisted models, but some lean/aggregate shapes can differ. Do not make them required in narrow UI types unless confirmed at runtime.
- Passwords are excluded from ordinary database reads. Signup may include a blank password property.
- The API does not provide total-count metadata for lists.
- Input interfaces in the backend are not runtime validators. Use exact field names and enum casing, and validate user input in React for usability, while still handling backend errors.

## 4. Errors and frontend handling

Common API errors are JSON shaped like:

```ts
{ code: number; message: string }
```

The custom backend error class normally serializes both fields. The generic fallback is `{ "code": 500, "message": "Something went wrong!" }`. Status codes vary by route; common ones include `400`, `401`, `403`, `404`, `500`, and some update routes use `304`. Use HTTP status as the primary signal and show a useful UI message when `message` is present.

Not every response is JSON: admin routes return HTML, script text, or redirects. Keep the React app on the member/store routes above. Upload middleware errors may also be Express-default responses. A client should tolerate text/non-JSON error bodies.

Key expected cases:

- `401`: missing/invalid member cookie.
- `403`: wrong account type, blocked user, or inactive store.
- `404`: missing account, product, or owned order/resource.
- `400`: invalid order input/status, missing product upload, duplicate signup, or similar rejected input.
- `500`: unexpected database/cast/validation errors. Backend runtime validation is incomplete, so not every bad input becomes `400`.

## 5. React implementation checklist

- [ ] Configure the public backend origin; do not hardcode a production URL that has not been supplied.
- [ ] Establish a same-origin proxy for local development and deployment, or arrange verified CORS/cookie support before direct cross-origin browser calls.
- [ ] Include credentials on login, signup, current-profile, protected product/order, store, and logout requests.
- [ ] Keep customer and store experiences role-aware; use `/detail` after auth to obtain current account data.
- [ ] Use exact endpoint paths, methods, body names, enum casing, and multipart field names in this guide.
- [ ] Treat `/stores` as including inactive entries and use account/product status before enabling actions.
- [ ] Handle raw arrays separately from wrapped responses; do not assume pagination totals.
- [ ] Build upload URLs from the stored path without duplicating `/uploads`.
- [ ] Do not implement backend-absent payment, stock decrement, cart persistence, password reset, or order transition behavior as if the server supports it.
- [ ] If the UI and response disagree, investigate the actual request/response and backend contract before changing frontend assumptions.

## 6. Admin routes: not part of the React JSON API

The backend's `/admin/*` routes are a separate EJS website using Express session authentication. Admin pages render HTML; login/signup redirect; unauthorized access can return HTML/script text; the admin “check-me” route does not return a JSON user object. There is no verified React-facing admin API. Do not build React screens against these routes as though they returned JSON.
