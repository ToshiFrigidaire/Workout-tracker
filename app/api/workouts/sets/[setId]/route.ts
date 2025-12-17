import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function PUT(req: NextRequest, { params }: { params: Promise<{ setId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { setId } = await params
    const body = await req.json()
    console.log("[PUT /api/workouts/sets] Received body:", body)
    
    const { reps, weight, rpe, completed } = body

    const db = getDb()

    // Verify set belongs to user's workout
    const set = db
      .prepare(
        `SELECT ws.* FROM workout_sets ws 
         JOIN workout_sessions wks ON ws.session_id = wks.id 
         WHERE ws.id = ? AND wks.user_id = ?`,
      )
      .get(setId, user.id)

    if (!set) {
      console.log("[PUT /api/workouts/sets] Set not found:", { setId, userId: user.id })
      return NextResponse.json({ error: "Set not found" }, { status: 404 })
    }

    console.log("[PUT /api/workouts/sets] Current set before update:", set)

    // Convert values to proper types, preserving existing values when a field is not provided
    const finalReps =
      reps === undefined
        ? set.reps
        : reps === null || reps === ""
        ? null
        : parseInt(String(reps), 10)

    const finalWeight =
      weight === undefined
        ? set.weight
        : weight === null || weight === ""
        ? null
        : parseFloat(String(weight))

    const finalRpe =
      rpe === undefined
        ? set.rpe
        : rpe === null || rpe === ""
        ? null
        : parseFloat(String(rpe))

    const finalCompleted =
      completed === undefined ? set.completed : completed ? 1 : 0

    console.log("[PUT /api/workouts/sets] Converted values:", { finalReps, finalWeight, finalRpe, finalCompleted })

    const updateResult = db.prepare("UPDATE workout_sets SET reps = ?, weight = ?, rpe = ?, completed = ? WHERE id = ?").run(
      finalReps,
      finalWeight,
      finalRpe,
      finalCompleted,
      setId,
    )

    console.log("[PUT /api/workouts/sets] Update result:", { changes: updateResult.changes })

    const updated = db.prepare("SELECT * FROM workout_sets WHERE id = ?").get(setId)

    console.log("[PUT /api/workouts/sets] Set after update:", updated)

    return NextResponse.json({ set: updated })
  } catch (error) {
    console.error("[PUT /api/workouts/sets] Error:", error)
    return NextResponse.json({ error: "Failed to update set", details: String(error) }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ setId: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { setId } = await params
    const db = getDb()

    // Verify set belongs to user's workout
    const set = db
      .prepare(
        `SELECT ws.* FROM workout_sets ws 
         JOIN workout_sessions wks ON ws.session_id = wks.id 
         WHERE ws.id = ? AND wks.user_id = ?`,
      )
      .get(setId, user.id)

    if (!set) {
      return NextResponse.json({ error: "Set not found" }, { status: 404 })
    }

    db.prepare("DELETE FROM workout_sets WHERE id = ?").run(setId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete set error:", error)
    return NextResponse.json({ error: "Failed to delete set" }, { status: 500 })
  }
}
