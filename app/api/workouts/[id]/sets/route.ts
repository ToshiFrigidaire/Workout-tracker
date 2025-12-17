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
    const { exercise_id } = await req.json()

    console.log("[POST /api/workouts/:id/sets] Adding set:", { sessionId, exercise_id })

    const db = getDb()

    // Verify workout belongs to user
    const workout = db.prepare("SELECT * FROM workout_sessions WHERE id = ? AND user_id = ?").get(sessionId, user.id)
    if (!workout) {
      console.log("[POST /api/workouts/:id/sets] Workout not found:", { sessionId, userId: user.id })
      return NextResponse.json({ error: "Workout not found" }, { status: 404 })
    }

    // Get max set number for this exercise in this workout
    const maxSet = db
      .prepare("SELECT MAX(set_number) as max FROM workout_sets WHERE session_id = ? AND exercise_id = ?")
      .get(sessionId, exercise_id) as { max: number | null }

    const setNumber = (maxSet.max || 0) + 1

    const result = db
      .prepare(
        "INSERT INTO workout_sets (session_id, exercise_id, set_number, reps, weight, completed) VALUES (?, ?, ?, NULL, NULL, 0)",
      )
      .run(sessionId, exercise_id, setNumber)

    console.log("[POST /api/workouts/:id/sets] Set created:", { setId: result.lastInsertRowid, setNumber })

    const set = db.prepare("SELECT * FROM workout_sets WHERE id = ?").get(result.lastInsertRowid)

    console.log("[POST /api/workouts/:id/sets] Set data:", set)

    return NextResponse.json({ set })
  } catch (error) {
    console.error("[POST /api/workouts/:id/sets] Error:", error)
    return NextResponse.json({ error: "Failed to add set", details: String(error) }, { status: 500 })
  }
}
