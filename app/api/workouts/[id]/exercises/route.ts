import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: sessionId } = await params
    const { exercise_id, sets: numSets = 3 } = await req.json()

    console.log("[POST /api/workouts/:id/exercises] Adding exercise:", { sessionId, exercise_id, numSets })

    const db = getDb()

    // Verify workout belongs to user
    const workout = db.prepare("SELECT * FROM workout_sessions WHERE id = ? AND user_id = ?").get(sessionId, user.id)
    if (!workout) {
      console.log("[POST /api/workouts/:id/exercises] Workout not found:", { sessionId, userId: user.id })
      return NextResponse.json({ error: "Workout not found" }, { status: 404 })
    }

    // Add sets for the exercise
    const insertSet = db.prepare(
      `INSERT INTO workout_sets (session_id, exercise_id, set_number, reps, weight, completed) 
       VALUES (?, ?, ?, NULL, NULL, 0)`,
    )

    for (let i = 1; i <= numSets; i++) {
      const result = insertSet.run(sessionId, exercise_id, i)
      console.log("[POST /api/workouts/:id/exercises] Created set:", { setId: result.lastInsertRowid, setNumber: i })
    }

    // Get the exercise info
    const exercise = db.prepare("SELECT * FROM exercises WHERE id = ?").get(exercise_id)
    const sets = db
      .prepare("SELECT * FROM workout_sets WHERE session_id = ? AND exercise_id = ? ORDER BY set_number")
      .all(sessionId, exercise_id)

    console.log("[POST /api/workouts/:id/exercises] Exercise added with sets:", { exercise_id, sets })

    return NextResponse.json({
      exercise: {
        ...exercise,
        sets,
      },
    })
  } catch (error) {
    console.error("[POST /api/workouts/:id/exercises] Error:", error)
    return NextResponse.json({ error: "Failed to add exercise", details: String(error) }, { status: 500 })
  }
}
