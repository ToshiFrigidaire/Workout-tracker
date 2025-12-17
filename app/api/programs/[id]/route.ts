import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const db = getDb()

    const program = db.prepare("SELECT * FROM programs WHERE id = ? AND user_id = ?").get(id, user.id)

    if (!program) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 })
    }

    // Get days with exercises
    const days = db.prepare("SELECT * FROM program_days WHERE program_id = ? ORDER BY day_order").all(id) as any[]

    const daysWithExercises = days.map((day) => {
      const exercises = db
        .prepare(
          `SELECT pe.*, e.name, e.muscle_group, e.instructions 
           FROM program_exercises pe 
           JOIN exercises e ON pe.exercise_id = e.id 
           WHERE pe.day_id = ? 
           ORDER BY pe.exercise_order`,
        )
        .all(day.id)
      return { ...day, exercises }
    })

    return NextResponse.json({ program, days: daysWithExercises })
  } catch (error) {
    console.error("Program fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch program" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { name, description } = await req.json()

    const db = getDb()

    const existing = db.prepare("SELECT * FROM programs WHERE id = ? AND user_id = ?").get(id, user.id)
    if (!existing) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 })
    }

    db.prepare("UPDATE programs SET name = ?, description = ? WHERE id = ?").run(name, description || null, id)

    const program = db.prepare("SELECT * FROM programs WHERE id = ?").get(id)

    return NextResponse.json({ program })
  } catch (error) {
    console.error("Program update error:", error)
    return NextResponse.json({ error: "Failed to update program" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const db = getDb()

    const existing = db.prepare("SELECT * FROM programs WHERE id = ? AND user_id = ?").get(id, user.id)
    if (!existing) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 })
    }

    db.prepare("DELETE FROM programs WHERE id = ?").run(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Program delete error:", error)
    return NextResponse.json({ error: "Failed to delete program" }, { status: 500 })
  }
}
