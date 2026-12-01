import { connect } from "./db.ts"
import { addUser, newUser } from "./admin.ts"

const db = await connect()
try {
  const created = await db.write(async session => {
    if (await db.users.findOne({ isAdmin: true }, { session })) return false
    const user = await newUser({
      username: process.env.ADMIN_USERNAME,
      name: process.env.ADMIN_NAME,
      dob: process.env.ADMIN_DOB,
      password: process.env.ADMIN_PASSWORD,
    }, true)
    await addUser(db, session, user, process.env.ADMIN_BUDGET_CENTS ?? 0)
    return true
  })
  console.log(created ? "Administrator and wishlist created." : "An administrator already exists.")
} finally {
  await db.close()
}
