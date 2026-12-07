import { createServer } from "node:http"
import type { IncomingMessage, ServerResponse } from "node:http"
import type { ClientSession } from "mongodb"
import { addUser, deleteUser, newUser, updateSettings } from "./admin.ts"
import { currentUser, jwtKey, login, logout, publicUser } from "./auth.ts"
import { connect, eventId } from "./db.ts"
import type { ImageFields, Store, User } from "./db.ts"
import { spin } from "./draw.ts"
import { newPost, visiblePosts } from "./feed.ts"
import { HttpError, id, json, payload, requireValue } from "./http.ts"
import { changeItem, getWishlist, wishlistItem } from "./wishlists.ts"

function sendImage(res: ServerResponse, attachment: ImageFields | null) {
  requireValue(attachment?.image && attachment.imageType, "Image not found", 404)
  const bytes = attachment.image.value()
  res.writeHead(200, { "Content-Type": attachment.imageType, "Content-Length": bytes.length })
  res.end(bytes)
}

export function handler(db: Store) {
  const authAttempts = new Map<string, number>()
  let authWindow = 0

  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("X-Content-Type-Options", "nosniff")
    try {
      const method = req.method
      const path = new URL(req.url ?? "/", "http://localhost").pathname
      if (method !== "GET" && method !== "HEAD") {
        const origin = req.headers.origin
        const expectedOrigin = process.env.APP_ORIGIN ?? `http://${req.headers.host}`
        requireValue(req.headers["sec-fetch-site"] !== "cross-site" && (!origin || origin === expectedOrigin),
          "Cross-origin request denied", 403)
      }

      async function authenticated(session?: ClientSession, admin = false) {
        const user = await currentUser(db, req, session)
        requireValue(user, "Sign in required", 401)
        requireValue(!admin || user.isAdmin, "Administrator access required", 403)
        return user
      }

      function write<T>(action: (session: ClientSession, user: User) => Promise<T>, admin = false) {
        return db.write(async session => action(session, await authenticated(session, admin)))
      }

      if (method === "GET" && path === "/api/health") return json(res, { ok: true })
      if (method === "POST" && (path === "/api/login" || path === "/api/register")) {
        const now = Date.now()
        if (now >= authWindow) {
          authAttempts.clear()
          authWindow = now + 60_000
        }
        const ip = req.socket.remoteAddress ?? ""
        const attempts = authAttempts.get(ip) ?? 0
        requireValue(attempts < 30 && (attempts > 0 || authAttempts.size < 1000), "Try again in a minute", 429)
        authAttempts.set(ip, attempts + 1)
        const body = await payload(req)
        if (path === "/api/login") return json(res, await login(db, res, body))

        const user = await newUser(body)
        await db.write(session => addUser(db, session, user, body.budgetCents ?? 0))
        return json(res, publicUser(user), 201)
      }
      if (method === "POST" && path === "/api/logout") {
        logout(res)
        return json(res, { ok: true })
      }
      if (method === "GET" && path === "/api/me") return json(res, publicUser(await authenticated()))

      if (method === "GET" && path === "/api/event") {
        const settings = await db.prisma.orm.eventSettings.where({ id: eventId })
          .select("wheelOpensAt", "feedReleasesAt", "rosterLocked").first()
        requireValue(settings, "Event settings are unavailable", 503)
        return json(res, settings)
      }
      if (method === "PATCH" && path === "/api/admin/event") {
        const body = await payload(req)
        await write(session => updateSettings(db, session, body), true)
        return json(res, { ok: true })
      }
      if (method === "GET" && path === "/api/admin/users") {
        await authenticated(undefined, true)
        const users = await db.users.find({}, { projection: { passwordHash: 0 } }).sort({ username: 1 }).toArray()
        return json(res, users.map(publicUser))
      }
      if (method === "POST" && path === "/api/admin/users") {
        await authenticated(undefined, true)
        const body = await payload(req)
        requireValue(body.isAdmin === undefined || typeof body.isAdmin === "boolean", "isAdmin must be a boolean")
        const user = await newUser(body, body.isAdmin === true)
        await write(session => addUser(db, session, user, body.budgetCents), true)
        return json(res, publicUser(user), 201)
      }
      const adminUser = /^\/api\/admin\/users\/([^/]+)$/.exec(path)
      if (method === "DELETE" && adminUser) {
        await write(session => deleteUser(db, session, id(adminUser[1])), true)
        return json(res, { ok: true })
      }

      if (method === "GET" && path === "/api/wishlist") {
        return json(res, await getWishlist(db, (await authenticated())._id))
      }
      if (method === "POST" && path === "/api/wishlist/items") {
        await authenticated()
        const item = await wishlistItem(await payload(req, true))
        const itemId = await write((session, user) => changeItem(db, session, user._id, undefined, item))
        return json(res, { id: itemId }, 201)
      }
      const item = /^\/api\/wishlist\/items\/([^/]+)(\/image)?$/.exec(path)
      if (item && !item[2] && method === "PUT") {
        await authenticated()
        const body = await payload(req, true)
        const update = await wishlistItem(body)
        await write((session, user) => changeItem(db, session, user._id, id(item[1]), update,
          body.removeImage === true || body.removeImage === "true"))
        return json(res, { ok: true })
      }
      if (item && !item[2] && method === "DELETE") {
        await write((session, user) => changeItem(db, session, user._id, id(item[1])))
        return json(res, { ok: true })
      }
      if (item?.[2] && method === "GET") {
        const user = await authenticated()
        const wishlist = await db.wishlists.findOne({ userId: user._id })
        requireValue(wishlist, "Wishlist not found", 404)
        return sendImage(res, await db.items.findOne({ _id: id(item[1]), wishlistId: wishlist._id }))
      }

      if (method === "POST" && path === "/api/draw/spin") {
        return json(res, await write((session, user) => spin(db, session, user._id)))
      }

      if (method === "GET" && path === "/api/feed") {
        const filter = await visiblePosts(db, (await currentUser(db, req))?._id)
        const posts = filter ? await db.posts.find(filter, { projection: { image: 0 } }).sort({ createdAt: -1 }).toArray() : []
        return json(res, posts.map(({ _id, userId, content, createdAt, imageType }) => ({
          id: _id, userId, content, createdAt, imageUrl: imageType ? `/api/feed/posts/${_id}/image` : null,
        })))
      }
      if (method === "POST" && path === "/api/feed/posts") {
        await authenticated()
        const post = await newPost(await payload(req, true))
        const result = await write((session, user) => db.posts.insertOne({ ...post, userId: user._id }, { session }))
        return json(res, { id: result.insertedId }, 201)
      }
      const post = /^\/api\/feed\/posts\/([^/]+)(\/image)?$/.exec(path)
      if (post?.[2] && method === "GET") {
        const filter = await visiblePosts(db, (await currentUser(db, req))?._id)
        requireValue(filter, "Image not found", 404)
        return sendImage(res, await db.posts.findOne({ ...filter, _id: id(post[1]) }))
      }
      if (post && !post[2] && method === "DELETE") {
        await write(async session => {
          const result = await db.posts.deleteOne({ _id: id(post[1]) }, { session })
          requireValue(result.deletedCount, "Post not found", 404)
        }, true)
        return json(res, { ok: true })
      }

      json(res, { error: "Route not found" }, 404)
    } catch (error) {
      if (error instanceof HttpError) return json(res, { error: error.message }, error.status)
      if (error instanceof Error && "code" in error && error.code === 11000) {
        return json(res, { error: "This record already exists" }, 409)
      }
      console.error(error instanceof Error ? error.name : "Unexpected error")
      json(res, { error: "Internal server error" }, 500)
    }
  }
}

if (import.meta.main) {
  const port = Number(process.env.API_PORT ?? 3001)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("API_PORT must be between 1 and 65535")
  try {
    jwtKey()
    const db = await connect()
    const server = createServer(handler(db))
    server.listen(port, process.env.API_HOST ?? "127.0.0.1", () => console.log(`API listening on port ${port}`))
    server.once("error", error => {
      console.error(`API could not listen: ${error.message}`)
      process.exitCode = 1
      void db.close()
    })
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      process.once(signal, () => server.close(() => void db.close()))
    }
  } catch (error) {
    console.error(error instanceof Error && error.name === "MongoServerSelectionError"
      ? "Could not connect to MongoDB. Check DATABASE_URL and confirm the replica set is running."
      : error instanceof Error ? error.message : "Could not start the API.")
    process.exitCode = 1
  }
}
