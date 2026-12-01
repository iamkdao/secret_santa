import { randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import type { IncomingMessage, ServerResponse } from "node:http"
import type { ClientSession } from "mongodb"
import { ObjectId } from "mongodb"
import jwt from "jsonwebtoken"
import type { Store, User } from "./db.ts"
import { requireValue, string } from "./http.ts"

const derive = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>
const cookie = process.env.NODE_ENV === "production" ? "__Host-santa" : "santa"
const flags = `Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`
const issuer = "secret-mf-santa"
const audience = "secret-mf-santa-api"
const tokenLifetime = 30 * 60

export function jwtKey() {
  const secret = process.env.JWT_SECRET
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
    throw new Error("JWT_SECRET must be 32 random bytes encoded as 64 hexadecimal characters")
  }
  return Buffer.from(secret, "hex")
}

export function username(value: unknown) {
  const name = string(value, "username", 40).toLowerCase()
  requireValue(/^[a-z0-9][a-z0-9_.-]*$/.test(name), "Username contains invalid characters")
  return name
}

function passwordInput(value: unknown) {
  requireValue(typeof value === "string" && value.length >= 8 && value.length <= 256,
    "Password must contain 8 to 256 characters")
  return value
}

export async function hashPassword(value: unknown) {
  const password = passwordInput(value)
  const salt = randomBytes(16).toString("hex")
  return `${salt}:${(await derive(password, salt, 64)).toString("hex")}`
}

export async function verifyPassword(value: unknown, stored?: string) {
  const password = passwordInput(value)
  const [salt, hash] = (stored ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":")
  if (!salt || !hash) return false
  const expected = Buffer.from(hash, "hex")
  const actual = await derive(password, salt, 64)
  return expected.length === actual.length && timingSafeEqual(expected, actual) && !!stored
}

export async function currentUser(db: Store, req: IncomingMessage, session?: ClientSession) {
  const token = req.headers.cookie?.split(";").map(pair => pair.trim())
    .find(pair => pair.startsWith(`${cookie}=`))?.slice(cookie.length + 1)
  if (!token) return null
  const key = jwtKey()
  let claims: string | jwt.JwtPayload
  try {
    claims = jwt.verify(token, key, { algorithms: ["HS256"], issuer, audience })
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null
    throw error
  }
  if (typeof claims === "string" || !Number.isFinite(claims.exp) ||
    typeof claims.sub !== "string" || !ObjectId.isValid(claims.sub)) return null
  return db.users.findOne({ _id: new ObjectId(claims.sub) }, { session })
}

export function publicUser(user: Pick<User, "_id" | "username" | "name" | "isAdmin">) {
  return { id: user._id, username: user.username, name: user.name, isAdmin: user.isAdmin }
}

export async function login(db: Store, res: ServerResponse, body: Record<string, unknown>) {
  const user = await db.users.findOne({ username: username(body.username) })
  requireValue(await verifyPassword(body.password, user?.passwordHash) && user, "Invalid credentials", 401)
  const token = jwt.sign({}, jwtKey(), {
    algorithm: "HS256",
    issuer,
    audience,
    subject: user._id.toHexString(),
    expiresIn: tokenLifetime,
  })
  res.setHeader("Set-Cookie", `${cookie}=${token}; ${flags}; Max-Age=${tokenLifetime}`)
  return publicUser(user)
}

export function logout(res: ServerResponse) {
  res.setHeader("Set-Cookie", `${cookie}=; ${flags}; Max-Age=0`)
}
