import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function PUT(req: NextRequest, { params }: { params: Promise<{ dayId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { dayId } = await params
    const { name } = await req.json()

    const db = getDb()

    // Verify day belongs to user's program
    const day = db
      .prepare(
        `SELECT pd.* FROM program_days pd 
         JOIN programs p ON pd.program_id = p.id 
         WHERE pd.id = ? AND p.user_id = ?`,
      )
      .get(dayId, user.id)

    if (!day) {
      return NextResponse.json({ error: "Day not found" }, { status: 404 })
    }

    db.prepare("UPDATE program_days SET name = ? WHERE id = ?").run(name, dayId)

    const updated = db.prepare("SELECT * FROM program_days WHERE id = ?").get(dayId)

    return NextResponse.json({ day: updated })
  } catch (error) {
    console.error("Day update error:", error)
    return NextResponse.json({ error: "Failed to update day" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ dayId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { dayId } = await params
    const db = getDb()

    // Verify day belongs to user's program
    const day = db
      .prepare(
        `SELECT pd.* FROM program_days pd 
         JOIN programs p ON pd.program_id = p.id 
         WHERE pd.id = ? AND p.user_id = ?`,
      )
      .get(dayId, user.id)

    if (!day) {
      return NextResponse.json({ error: "Day not found" }, { status: 404 })
    }

    db.prepare("DELETE FROM program_days WHERE id = ?").run(dayId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Day delete error:", error)
    return NextResponse.json({ error: "Failed to delete day" }, { status: 500 })
  }
}
