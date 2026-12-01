import type { IncomingMessage, ServerResponse } from "node:http"
import { Binary, ObjectId } from "mongodb"

export class HttpError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function requireValue(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new HttpError(status, message)
}

export function id(value: string) {
  requireValue(/^[a-f0-9]{24}$/i.test(value), "Invalid ID")
  return new ObjectId(value)
}

export function string(value: unknown, name: string, max: number) {
  requireValue(typeof value === "string" && value.trim().length > 0 && value.length <= max,
    `${name} must contain 1 to ${max} characters`)
  return value.trim()
}

export function cents(value: unknown, name: string) {
  const amount = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value
  requireValue(typeof amount === "number" && Number.isInteger(amount) && amount >= 0 && amount <= 2_147_483_647,
    `${name} must be a nonnegative integer amount in cents`)
  return amount
}

export function date(value: unknown, name: string, dayOnly = false) {
  const pattern = dayOnly ? /^\d{4}-\d\d-\d\d$/ : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/
  requireValue(typeof value === "string" && pattern.test(value), `${name} must be an ISO ${dayOnly ? "date" : "UTC timestamp"}`)
  const parsed = new Date(value)
  requireValue(Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 19) ===
    (dayOnly ? `${value}T00:00:00` : value.slice(0, 19)), `${name} is invalid`)
  return parsed
}

const imageLimit = 2 * 1024 * 1024

export function link(value: unknown) {
  const parsed = URL.parse(string(value, "link", 2000))
  requireValue(parsed && ["https:", "http:"].includes(parsed.protocol), "Link must be an HTTP(S) URL")
  return parsed.href
}

export async function payload(req: IncomingMessage, multipart = false) {
  const contentType = req.headers["content-type"] ?? ""
  const form = multipart && /^multipart\/form-data;/i.test(contentType)
  requireValue(form || /^application\/json(?:;|$)/i.test(contentType),
    multipart ? "Use JSON or multipart/form-data" : "Use application/json", 415)

  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    total += chunk.length
    requireValue(total <= (form ? imageLimit + 64 * 1024 : 64 * 1024), "Request body is too large", 413)
    chunks.push(chunk)
  }
  const body = Buffer.concat(chunks)
  let value: unknown
  try {
    value = form
      ? Object.fromEntries(await new Response(new Uint8Array(body), { headers: { "content-type": contentType } }).formData())
      : JSON.parse(body.toString("utf8"))
  } catch {
    throw new HttpError(400, "Invalid request body")
  }
  requireValue(value && typeof value === "object" && !Array.isArray(value), "Expected an object")
  return value as Record<string, unknown>
}

export async function image(value: unknown) {
  if (value === undefined || value === null) return {}
  requireValue(value instanceof File, "Image must be a multipart file")
  requireValue(value.size > 0 && value.size <= imageLimit, "Image must be between 1 byte and 2 MiB")
  const bytes = Buffer.from(await value.arrayBuffer())
  let imageType: string | undefined
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) imageType = "image/png"
  if (bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) imageType = "image/jpeg"
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") imageType = "image/webp"
  requireValue(imageType, "Image must be PNG, JPEG, or WebP")
  return { image: new Binary(bytes), imageType }
}

export function json(res: ServerResponse, data: unknown, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" })
  res.end(JSON.stringify(data))
}
