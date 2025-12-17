import { type NextRequest, NextResponse } from "next/server"
import { getDb, hashPassword, generateSessionId } from "@/lib/db"
import { cookies } from "next/headers"

export async function POST(req: NextRequest) {
  try {
    const { email, password, name } = await req.json()

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 })
    }

    const db = getDb()

    // Check if user exists
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email)
    if (existing) {
      return NextResponse.json({ error: "Email already registered" }, { status: 400 })
    }

    // Create user
    const passwordHash = await hashPassword(password)
    const result = db
      .prepare("INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)")
      .run(email, passwordHash, name || null)

    // Create session
    const sessionId = generateSessionId()
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

    db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(
      sessionId,
      result.lastInsertRowid,
      expiresAt.toISOString(),
    )

    // Set cookie
    const cookieStore = await cookies()
    cookieStore.set("session_id", sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
    })

    return NextResponse.json({
      user: { id: result.lastInsertRowid, email, name },
    })
  } catch (error) {
    console.error("Register error:", error)
    return NextResponse.json({ error: "Registration failed" }, { status: 500 })
  }
}
