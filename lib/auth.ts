import { cookies } from "next/headers"
import { getDb } from "./db"

export interface User {
  id: number
  email: string
  name: string | null
}

export async function getSession(): Promise<User | null> {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get("session_id")?.value

  if (!sessionId) return null

  const db = getDb()
  const session = db
    .prepare(
      `SELECT s.*, u.id as user_id, u.email, u.name 
       FROM sessions s 
       JOIN users u ON s.user_id = u.id 
       WHERE s.id = ? AND s.expires_at > datetime('now')`,
    )
    .get(sessionId) as { user_id: number; email: string; name: string | null } | undefined

  if (!session) return null

  return {
    id: session.user_id,
    email: session.email,
    name: session.name,
  }
}

export async function requireAuth(): Promise<User> {
  const user = await getSession()
  if (!user) {
    throw new Error("Unauthorized")
  }
  return user
}
