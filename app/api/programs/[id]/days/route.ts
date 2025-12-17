import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: programId } = await params
    const { name } = await req.json()

    const db = getDb()

    // Verify program belongs to user
    const program = db.prepare("SELECT * FROM programs WHERE id = ? AND user_id = ?").get(programId, user.id)
    if (!program) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 })
    }

    // Get max order
    const maxOrder = db
      .prepare("SELECT MAX(day_order) as max FROM program_days WHERE program_id = ?")
      .get(programId) as {
      max: number | null
    }
    const order = (maxOrder.max || 0) + 1

    const result = db
      .prepare("INSERT INTO program_days (program_id, name, day_order) VALUES (?, ?, ?)")
      .run(programId, name || `Day ${order}`, order)

    const day = db.prepare("SELECT * FROM program_days WHERE id = ?").get(result.lastInsertRowid)

    return NextResponse.json({ day })
  } catch (error) {
    console.error("Day create error:", error)
    return NextResponse.json({ error: "Failed to create day" }, { status: 500 })
  }
}
