import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function GET(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") || ""
    const muscleGroup = searchParams.get("muscleGroup") || ""

    const db = getDb()

    let query = "SELECT * FROM exercises WHERE (user_id IS NULL OR user_id = ?)"
    const params: (string | number)[] = [user.id]

    if (search) {
      query += " AND name LIKE ?"
      params.push(`%${search}%`)
    }

    if (muscleGroup) {
      query += " AND muscle_group = ?"
      params.push(muscleGroup)
    }

    query += " ORDER BY name ASC"

    const exercises = db.prepare(query).all(...params)

    return NextResponse.json({ exercises })
  } catch (error) {
    console.error("Exercises fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch exercises" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { name, muscle_group, instructions, media_url } = await req.json()

    if (!name || !muscle_group) {
      return NextResponse.json({ error: "Name and muscle group required" }, { status: 400 })
    }

    const db = getDb()

    const result = db
      .prepare(
        "INSERT INTO exercises (name, muscle_group, instructions, media_url, user_id, is_custom) VALUES (?, ?, ?, ?, ?, 1)",
      )
      .run(name, muscle_group, instructions || null, media_url || null, user.id)

    const exercise = db.prepare("SELECT * FROM exercises WHERE id = ?").get(result.lastInsertRowid)

    return NextResponse.json({ exercise })
  } catch (error) {
    console.error("Exercise create error:", error)
    return NextResponse.json({ error: "Failed to create exercise" }, { status: 500 })
  }
}
