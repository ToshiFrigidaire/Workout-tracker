import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function POST(req: NextRequest, { params }: { params: Promise<{ dayId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { dayId } = await params
    const { exercise_id, sets, reps, notes, superset_group } = await req.json()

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

    // Get max order
    const maxOrder = db
      .prepare("SELECT MAX(exercise_order) as max FROM program_exercises WHERE day_id = ?")
      .get(dayId) as { max: number | null }
    const order = (maxOrder.max || 0) + 1

    const result = db
      .prepare(
        `INSERT INTO program_exercises (day_id, exercise_id, exercise_order, sets, reps, notes, superset_group) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(dayId, exercise_id, order, sets || 3, reps || "8-12", notes || null, superset_group || null)

    const exercise = db
      .prepare(
        `SELECT pe.*, e.name, e.muscle_group, e.instructions 
         FROM program_exercises pe 
         JOIN exercises e ON pe.exercise_id = e.id 
         WHERE pe.id = ?`,
      )
      .get(result.lastInsertRowid)

    return NextResponse.json({ exercise })
  } catch (error) {
    console.error("Add exercise error:", error)
    return NextResponse.json({ error: "Failed to add exercise" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ dayId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { dayId } = await params
    const { exercises } = await req.json()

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

    // Update order for all exercises
    const updateStmt = db.prepare("UPDATE program_exercises SET exercise_order = ? WHERE id = ?")
    exercises.forEach((ex: { id: number }, index: number) => {
      updateStmt.run(index + 1, ex.id)
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Reorder exercises error:", error)
    return NextResponse.json({ error: "Failed to reorder exercises" }, { status: 500 })
  }
}
