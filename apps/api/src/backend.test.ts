import assert from "node:assert/strict"
import { createServer } from "node:http"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import test from "node:test"
import { ObjectId } from "mongodb"
import jwt from "jsonwebtoken"
import { hashPassword, verifyPassword } from "./auth.ts"
import type { Store } from "./db.ts"
import { assign } from "./draw.ts"
import { feedFilter } from "./feed.ts"
import { handler } from "./server.ts"
import { changeItem, wishlistItem } from "./wishlists.ts"
import type { ClientSession } from "mongodb"

test("passwords are salted and only the original password verifies", async () => {
  const password = "example-password"
  const stored = await hashPassword(password)
  assert.notEqual(stored, await hashPassword(password))
  assert.equal(await verifyPassword(password, stored), true)
  assert.equal(await verifyPassword("wrong-password", stored), false)
  assert.equal(await verifyPassword(password), false)
})

test("draw assigns everyone one different, unique recipient", () => {
  assert.throws(() => assign(["only one"]), { status: 409 })
  for (const size of [2, 3, 10, 50]) {
    const users = Array.from({ length: size }, (_, i) => i)
    const recipients = assign(users)
    assert.deepEqual(new Set(recipients), new Set(users))
    assert.ok(users.every((user, i) => user !== recipients[i]))
  }
})

test("feed opens to guests at the release timestamp", () => {
  const userId = new ObjectId()
  const release = new Date("2026-12-25T00:00:00Z")
  const before = new Date(release.getTime() - 1)
  assert.deepEqual(feedFilter(release, userId, before), { userId })
  assert.equal(feedFilter(release, undefined, before), null)
  assert.deepEqual(feedFilter(release, undefined, release), {})
})

test("wishlist writes enforce the price cap and reject unsafe links and uploads", async () => {
  const db = {
    wishlists: { findOne: async () => ({ _id: new ObjectId(), budgetCents: 1000 }) },
  } as unknown as Store
  const item = await wishlistItem({ name: "Gift", priceCents: "1001" })
  await assert.rejects(changeItem(db, {} as ClientSession, new ObjectId(), undefined, item), { status: 409 })
  await assert.rejects(wishlistItem({ name: "Gift", priceCents: 500, link: "javascript:alert(1)" }), { status: 400 })
  await assert.rejects(wishlistItem({
    name: "Gift", priceCents: 500, image: new File(["<svg/>"], "picture.png", { type: "image/png" }),
  }), { status: 400 })
})

test("routes deny private reads and cross-origin writes", async () => {
  const db = {
    settings: { findOne: async () => ({ feedReleasesAt: null }) },
  } as unknown as Store
  const server = createServer(handler(db)).listen(0, "127.0.0.1")
  try {
    await once(server, "listening")
    const address = server.address()
    assert.ok(address && typeof address !== "string")
    const base = `http://127.0.0.1:${address.port}`
    assert.deepEqual(await (await fetch(`${base}/api/feed`)).json(), [])
    assert.equal((await fetch(`${base}/api/feed/posts/${new ObjectId()}/image`)).status, 404)
    assert.equal((await fetch(`${base}/api/wishlist`)).status, 401)
    assert.equal((await fetch(`${base}/api/login`, {
      method: "POST", headers: { Origin: "https://other.example" },
    })).status, 403)
  } finally {
    server.close()
  }
})

test("guests can register a participant and wishlist without granting admin access", async t => {
  const users: unknown[] = []
  const wishlists: unknown[] = []
  const db = {
    write: async (operation: (session: ClientSession) => Promise<unknown>) => operation({} as ClientSession),
    users: { insertOne: async (user: unknown) => users.push(user) },
    wishlists: { insertOne: async (wishlist: unknown) => wishlists.push(wishlist) },
  } as unknown as Store
  const server = createServer(handler(db)).listen(0, "127.0.0.1")
  t.after(() => { server.close() })
  await once(server, "listening")
  const address = server.address()
  assert.ok(address && typeof address !== "string")
  const response = await fetch(`http://127.0.0.1:${address.port}/api/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "New Participant", username: "new-user", dob: "2000-01-01",
      password: "example-password", budgetCents: 2500, isAdmin: true,
    }),
  })
  assert.equal(response.status, 201)
  const user = await response.json()
  assert.deepEqual(user, { id: user.id, name: "New Participant", username: "new-user", isAdmin: false })
  assert.equal(users.length, 1)
  const stored = users[0] as { _id: ObjectId; isAdmin: boolean; passwordHash: string }
  assert.equal(stored.isAdmin, false)
  assert.equal(await verifyPassword("example-password", stored.passwordHash), true)
  assert.deepEqual(wishlists, [{ userId: stored._id, budgetCents: 2500 }])
})

test("login issues a JWT cookie and protected routes verify it against the current user", async t => {
  const previousSecret = process.env.JWT_SECRET
  const key = randomBytes(32)
  process.env.JWT_SECRET = key.toString("hex")
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const password = "example-password"
  const user = {
    _id: new ObjectId(), username: "santa", name: "Santa", isAdmin: true,
    passwordHash: await hashPassword(password),
  }
  let accountExists = true
  const db = {
    users: { findOne: async (query: { username?: string; _id?: ObjectId }) =>
      accountExists && (query.username === user.username || query._id?.equals(user._id)) ? user : null },
  } as unknown as Store
  const server = createServer(handler(db)).listen(0, "127.0.0.1")
  t.after(() => { server.close() })
  await once(server, "listening")
  const address = server.address()
  assert.ok(address && typeof address !== "string")
  const base = `http://127.0.0.1:${address.port}`
  const login = await fetch(`${base}/api/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: user.username, password }),
  })
  assert.equal(login.status, 200)
  const header = login.headers.get("set-cookie")
  assert.ok(header?.includes("HttpOnly"))
  assert.ok(header?.includes("Max-Age=1800"))
  const [cookie] = header!.split(";")
  const cookieName = cookie.split("=")[0]
  const me = (cookie: string) => fetch(`${base}/api/me`, { headers: { cookie } })
  assert.equal((await me(cookie)).status, 200)
  assert.equal((await me(`${cookie}invalid`)).status, 401)
  const expired = jwt.sign({}, key, {
    issuer: "secret-mf-santa", audience: "secret-mf-santa-api",
    subject: user._id.toHexString(), expiresIn: -1,
  })
  assert.equal((await me(`${cookieName}=${expired}`)).status, 401)
  const logout = await fetch(`${base}/api/logout`, { method: "POST", headers: { cookie } })
  assert.equal(logout.status, 200)
  assert.ok(logout.headers.get("set-cookie")?.includes("Max-Age=0"))
  accountExists = false
  assert.equal((await me(cookie)).status, 401)
})
