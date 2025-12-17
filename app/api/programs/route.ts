import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function GET() {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = getDb()
    const programs = db.prepare("SELECT * FROM programs WHERE user_id = ? ORDER BY created_at DESC").all(user.id)

    // Get day count for each program
    const programsWithDays = programs.map((program: any) => {
      const dayCount = db
        .prepare("SELECT COUNT(*) as count FROM program_days WHERE program_id = ?")
        .get(program.id) as {
        count: number
      }
      return { ...program, dayCount: dayCount.count }
    })

    return NextResponse.json({ programs: programsWithDays })
  } catch (error) {
    console.error("Programs fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch programs" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { name, description } = await req.json()

    if (!name) {
      return NextResponse.json({ error: "Name required" }, { status: 400 })
    }

    const db = getDb()
    const result = db
      .prepare("INSERT INTO programs (name, description, user_id) VALUES (?, ?, ?)")
      .run(name, description || null, user.id)

    const program = db.prepare("SELECT * FROM programs WHERE id = ?").get(result.lastInsertRowid)

    return NextResponse.json({ program })
  } catch (error) {
    console.error("Program create error:", error)
    return NextResponse.json({ error: "Failed to create program" }, { status: 500 })
  }
}
