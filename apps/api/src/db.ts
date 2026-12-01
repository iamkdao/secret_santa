import dotenv from "dotenv"
import { Binary, MongoClient, ObjectId } from "mongodb"
import type { ClientSession } from "mongodb"
import { fileURLToPath } from "node:url"
import { bindPrisma } from "../../../prisma/db.ts"

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true })

export interface User {
  _id: ObjectId
  username: string
  name: string
  dob: Date
  passwordHash: string
  isAdmin: boolean
}

export interface ImageFields {
  image?: Binary
  imageType?: string
}

export const eventId = "secret-santa"

export async function connect() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL is required")
  const client = new MongoClient(url, { serverSelectionTimeoutMS: 5000 })
  try {
    const db = client.db()
    const topology = await db.command({ hello: 1 })
    if (!topology.setName && topology.msg !== "isdbgrid") {
      throw new Error("A MongoDB replica set or sharded cluster is required for transactions")
    }
    const users = db.collection<User>("users")
    const wishlists = db.collection<{ userId: ObjectId; budgetCents: number }>("wishlists")
    const items = db.collection<ImageFields & {
      wishlistId: ObjectId; name: string; priceCents: number; link?: string
    }>("wishlistItems")
    const posts = db.collection<ImageFields & {
      userId: ObjectId; content?: string; createdAt: Date
    }>("posts")
    const settings = db.collection<{
      _id: string; wheelOpensAt: Date | null; feedReleasesAt: Date | null
      rosterLocked: boolean; writeVersion: number
    }>("eventSettings")
    const draws = db.collection<{ userId: ObjectId; recipientId: ObjectId }>("drawResults")

    await Promise.all([
      users.createIndex({ username: 1 }, { unique: true }),
      wishlists.createIndex({ userId: 1 }, { unique: true }),
      items.createIndex({ wishlistId: 1 }),
      posts.createIndex({ createdAt: 1 }),
      posts.createIndex({ userId: 1, createdAt: 1 }),
      draws.createIndex({ userId: 1 }, { unique: true }),
      draws.createIndex({ recipientId: 1 }, { unique: true }),
    ])
    try {
      await settings.updateOne({ _id: eventId }, { $setOnInsert: {
        wheelOpensAt: null, feedReleasesAt: null, rosterLocked: false, writeVersion: 0,
      } }, { upsert: true })
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === 11000)) throw error
    }

    function write<T>(operation: (session: ClientSession) => Promise<T>) {
      return client.withSession(session => session.withTransaction(async () => {
        // Serialize writes that depend on the same roster and budgets.
        await settings.updateOne({ _id: eventId }, { $bit: { writeVersion: { xor: 1 } } }, { session })
        return operation(session)
      }))
    }

    const prisma = bindPrisma(client, db.databaseName)
    async function close() {
      try {
        await prisma.close()
      } finally {
        await client.close()
      }
    }
    return { close, prisma, users, wishlists, items, posts, settings, draws, write }
  } catch (error) {
    await client.close()
    throw error
  }
}

export type Store = Awaited<ReturnType<typeof connect>>
