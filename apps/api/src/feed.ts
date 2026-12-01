import type { Store } from "./db.ts"
import { eventId } from "./db.ts"
import type { ObjectId } from "mongodb"
import { image, requireValue, string } from "./http.ts"

export function feedFilter(release: Date | null | undefined, userId?: ObjectId, now = new Date()) {
  if (release && release <= now) return {}
  return userId ? { userId } : null
}

export async function visiblePosts(db: Store, userId?: ObjectId) {
  const settings = await db.settings.findOne({ _id: eventId })
  return feedFilter(settings?.feedReleasesAt, userId)
}

export async function newPost(body: Record<string, unknown>) {
  const content = body.content === undefined || body.content === "" ? undefined : string(body.content, "content", 20_000)
  const attachment = await image(body.image)
  requireValue(content || attachment.image, "A post needs text or an image")
  return { ...(content ? { content } : {}), ...attachment, createdAt: new Date() }
}
