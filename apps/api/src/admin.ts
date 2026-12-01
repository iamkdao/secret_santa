import { ObjectId } from "mongodb"
import type { ClientSession } from "mongodb"
import type { Store } from "./db.ts"
import { eventId } from "./db.ts"
import { hashPassword, username } from "./auth.ts"
import { cents, date, requireValue, string } from "./http.ts"

export async function newUser(body: Record<string, unknown>, isAdmin = false) {
  const dob = date(body.dob, "dob", true)
  requireValue(dob <= new Date(), "Date of birth must not be in the future")
  return {
    _id: new ObjectId(),
    username: username(body.username),
    name: string(body.name, "name", 100),
    dob,
    passwordHash: await hashPassword(body.password),
    isAdmin,
  }
}

export async function addUser(db: Store, session: ClientSession, user: Awaited<ReturnType<typeof newUser>>, budget: unknown) {
  await db.users.insertOne(user, { session })
  await db.wishlists.insertOne({ userId: user._id, budgetCents: cents(budget, "budgetCents") }, { session })
}

export async function deleteUser(db: Store, session: ClientSession, userId: ObjectId) {
  const user = await db.users.findOne({ _id: userId }, { session })
  requireValue(user, "User not found", 404)
  if (user.isAdmin) {
    requireValue(await db.users.countDocuments({ isAdmin: true }, { session }) > 1,
      "The last administrator cannot be deleted", 409)
  }
  requireValue(!await db.draws.findOne({ userId }, { session }), "A participant with a draw assignment cannot be deleted", 409)
  const wishlist = await db.wishlists.findOneAndDelete({ userId }, { session })
  if (wishlist) await db.items.deleteMany({ wishlistId: wishlist._id }, { session })
  await db.posts.deleteMany({ userId }, { session })
  await db.users.deleteOne({ _id: userId }, { session })
}

export async function updateSettings(db: Store, session: ClientSession, body: Record<string, unknown>) {
  const updates: { feedReleasesAt?: Date | null; wheelOpensAt?: Date | null } = {}
  for (const key of ["feedReleasesAt", "wheelOpensAt"] as const) {
    if (key in body) updates[key] = body[key] === null ? null : date(body[key], key)
  }
  requireValue(Object.keys(updates).length, "Provide a release date or wheel opening date")
  const settings = await db.settings.findOne({ _id: eventId }, { session })
  requireValue(updates.wheelOpensAt === undefined || !settings?.rosterLocked,
    "The wheel opening date is locked after the first draw", 409)
  await db.settings.updateOne({ _id: eventId }, { $set: updates }, { session })
}
