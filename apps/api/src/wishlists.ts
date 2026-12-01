import type { ClientSession, ObjectId } from "mongodb"
import type { Store } from "./db.ts"
import { cents, image, link, requireValue, string } from "./http.ts"

export async function getWishlist(db: Store, userId: ObjectId) {
  const wishlist = await db.wishlists.findOne({ userId })
  requireValue(wishlist, "Wishlist not found", 404)
  const items = await db.items.find({ wishlistId: wishlist._id }, { projection: { image: 0 } }).sort({ _id: 1 }).toArray()
  return {
    budgetCents: wishlist.budgetCents,
    items: items.map(({ _id, name, priceCents, link, imageType }) => ({
      id: _id, name, priceCents, link, imageUrl: imageType ? `/api/wishlist/items/${_id}/image` : null,
    })),
  }
}

export async function wishlistItem(body: Record<string, unknown>) {
  return {
    name: string(body.name, "name", 200),
    priceCents: cents(body.priceCents, "priceCents"),
    ...(body.link === undefined || body.link === "" || body.link === null ? {} : { link: link(body.link) }),
    ...await image(body.image),
  }
}

export async function changeItem(
  db: Store, session: ClientSession, userId: ObjectId, itemId?: ObjectId,
  item?: Awaited<ReturnType<typeof wishlistItem>>, removeImage = false,
) {
  const wishlist = await db.wishlists.findOne({ userId }, { session })
  requireValue(wishlist, "Wishlist not found", 404)
  const wishlistId = wishlist._id
  const filter = { _id: itemId, wishlistId }
  if (!item && itemId) {
    requireValue((await db.items.deleteOne(filter, { session })).deletedCount, "Item not found", 404)
    return
  }
  requireValue(item, "Item details are required")
  requireValue(item.priceCents <= wishlist.budgetCents, "Item exceeds the wishlist price limit", 409)
  if (!itemId) return (await db.items.insertOne({ ...item, wishlistId }, { session })).insertedId
  const update = await db.items.updateOne(filter, {
    $set: item,
    $unset: { ...(item.link ? {} : { link: "" }), ...(removeImage && !item.image ? { image: "", imageType: "" } : {}) },
  }, { session })
  requireValue(update.matchedCount, "Item not found", 404)
  return itemId
}
