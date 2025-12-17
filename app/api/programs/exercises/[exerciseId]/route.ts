import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function PUT(req: NextRequest, { params }: { params: Promise<{ exerciseId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { exerciseId } = await params
    const { sets, reps, notes, superset_group } = await req.json()

    const db = getDb()

    // Verify exercise belongs to user's program
    const exercise = db
      .prepare(
        `SELECT pe.* FROM program_exercises pe 
         JOIN program_days pd ON pe.day_id = pd.id 
         JOIN programs p ON pd.program_id = p.id 
         WHERE pe.id = ? AND p.user_id = ?`,
      )
      .get(exerciseId, user.id)

    if (!exercise) {
      return NextResponse.json({ error: "Exercise not found" }, { status: 404 })
    }

    db.prepare("UPDATE program_exercises SET sets = ?, reps = ?, notes = ?, superset_group = ? WHERE id = ?").run(
      sets,
      reps,
      notes || null,
      superset_group || null,
      exerciseId,
    )

    const updated = db
      .prepare(
        `SELECT pe.*, e.name, e.muscle_group, e.instructions 
         FROM program_exercises pe 
         JOIN exercises e ON pe.exercise_id = e.id 
         WHERE pe.id = ?`,
      )
      .get(exerciseId)

    return NextResponse.json({ exercise: updated })
  } catch (error) {
    console.error("Update exercise error:", error)
    return NextResponse.json({ error: "Failed to update exercise" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ exerciseId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { exerciseId } = await params
    const db = getDb()

    // Verify exercise belongs to user's program
    const exercise = db
      .prepare(
        `SELECT pe.* FROM program_exercises pe 
         JOIN program_days pd ON pe.day_id = pd.id 
         JOIN programs p ON pd.program_id = p.id 
         WHERE pe.id = ? AND p.user_id = ?`,
      )
      .get(exerciseId, user.id)

    if (!exercise) {
      return NextResponse.json({ error: "Exercise not found" }, { status: 404 })
    }

    db.prepare("DELETE FROM program_exercises WHERE id = ?").run(exerciseId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete exercise error:", error)
    return NextResponse.json({ error: "Failed to delete exercise" }, { status: 500 })
  }
}
