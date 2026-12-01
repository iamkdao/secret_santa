# shadcn/ui monorepo template

This is a Vite monorepo template with shadcn/ui.

## Backend

Use Node 24.11 or later and a MongoDB 8 replica set or sharded cluster. Put the connection string, including the database name, in the root `.env` as `DATABASE_URL`. The API creates its indexes and event settings at startup. User deletion and draw assignment use MongoDB transactions.

Set `ADMIN_USERNAME`, `ADMIN_NAME`, `ADMIN_DOB` (YYYY-MM-DD), and `ADMIN_PASSWORD` in the root `.env` to seed the first administrator and their wishlist. `ADMIN_BUDGET_CENTS` defaults to zero. The seed skips account creation when an administrator already exists. Run these commands from the repository root.

```sh
npm run seed --workspace @workspace/api
npm run dev --workspace @workspace/api
```

The API requires `JWT_SECRET` in the root `.env`. Generate a separate secret for each environment with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Use the same secret across API instances in that environment. Sign-in cookies expire after 30 minutes. Logout clears the browser cookie, and a copied token can still be used until it expires.

When upgrading an existing database, switch all API instances to JWT before dropping the legacy `sessions` collection. Existing users will need to sign in again. Confirm `DATABASE_URL` points to the intended database, review the migration with `npx prisma db migrate --show`, then apply it with `npx prisma db migrate`.

The API listens on `127.0.0.1:3001` by default. Set `API_HOST` and `API_PORT` to override that. Serve or proxy `/api` on the same origin as the frontend and set `APP_ORIGIN` to that origin when the proxy rewrites the Host header or uses HTTPS. In production, set `NODE_ENV=production` and serve over HTTPS for secure cookies.

| Method and path | Request |
| --- | --- |
| `POST /api/login` | JSON with `username` and `password`. Sets a JWT cookie. |
| `POST /api/logout`, `GET /api/me` | Sign out or retrieve the signed-in profile. |
| `GET /api/event`, `PATCH /api/admin/event` | Read or set `wheelOpensAt` and `feedReleasesAt`. Send UTC ISO timestamps or `null` to close an unreleased feature. |
| `GET /api/admin/users`, `POST /api/admin/users` | List or create users. Creation takes `username`, `name`, `dob`, `password`, `budgetCents`, and optional `isAdmin`. |
| `DELETE /api/admin/users/:id` | Remove a user and their wishlist and posts. The last admin and assigned participants are protected from deletion. |
| `GET /api/wishlist` | Read your wishlist and its per-item price cap. |
| `POST /api/wishlist/items`, `PUT /api/wishlist/items/:id` | Send `name`, `priceCents`, and optional `link` and `image`. For an update, send `removeImage=true` to clear the existing image. |
| `DELETE /api/wishlist/items/:id` | Delete your wishlist item. |
| `GET /api/feed`, `POST /api/feed/posts` | Read posts or submit `content`, an `image`, or both. Before release, only the author can see a post and its image. After release the feed is public. |
| `DELETE /api/feed/posts/:id` | Delete a post as an admin. |
| `POST /api/draw/spin` | Return your assigned recipient. The first spin freezes the roster and assigns all current users, including admins. Repeated spins return the same recipient. |

Send JSON for text-only submissions and multipart form data for uploads. Uploads accept PNG, JPEG, or WebP up to 2 MiB. List responses include image URLs with the same access rules as their parent records.

## Adding components

To add components to your app, run the following command at the root of your `web` app:

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

This will place the ui components in the `packages/ui/src/components` directory.

## Using components

To use the components in your app, import them from the `ui` package.

```tsx
import { Button } from "@workspace/ui/components/button";
```
