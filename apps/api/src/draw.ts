import { randomInt } from "node:crypto"
import type { ClientSession, ObjectId } from "mongodb"
import { eventId } from "./db.ts"
import type { Store } from "./db.ts"
import { requireValue } from "./http.ts"

export function assign<T>(participants: readonly T[]) {
  requireValue(participants.length >= 2, "At least two users are needed to open the draw", 409)
  const recipients = [...participants]
  // Sattolo's shuffle makes a single cycle, so nobody draws themselves.
  for (let i = recipients.length - 1; i > 0; i--) {
    const j = randomInt(i)
    const recipient = recipients[i]
    recipients[i] = recipients[j]
    recipients[j] = recipient
  }
  return recipients
}

export async function spin(db: Store, session: ClientSession, userId: ObjectId) {
  const settings = await db.settings.findOne({ _id: eventId }, { session })
  requireValue(settings?.wheelOpensAt && settings.wheelOpensAt <= new Date(), "The wheel is closed", 409)

  if (!settings.rosterLocked) {
    const users = await db.users.find({}, { session, projection: { _id: 1 } }).toArray()
    const recipients = assign(users.map(user => user._id))
    await db.draws.insertMany(users.map((user, i) => ({ userId: user._id, recipientId: recipients[i] })), { session })
    await db.settings.updateOne({ _id: eventId }, { $set: { rosterLocked: true } }, { session })
  }

  const result = await db.draws.findOne({ userId }, { session })
  requireValue(result, "You joined after the draw started", 409)
  const recipient = await db.users.findOne({ _id: result.recipientId }, { session, projection: { name: 1 } })
  requireValue(recipient, "Draw recipient not found", 409)
  return { id: recipient._id, name: recipient.name }
}
