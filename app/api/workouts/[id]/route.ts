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

    const workout = db
      .prepare(
        `SELECT ws.*, pd.name as day_name, p.name as program_name 
         FROM workout_sessions ws 
         LEFT JOIN program_days pd ON ws.program_day_id = pd.id 
         LEFT JOIN programs p ON pd.program_id = p.id 
         WHERE ws.id = ? AND ws.user_id = ?`,
      )
      .get(id, user.id)

    if (!workout) {
      return NextResponse.json({ error: "Workout not found" }, { status: 404 })
    }

    // Get all sets with exercise info
    const sets = db
      .prepare(
        `SELECT ws.*, e.name as exercise_name, e.muscle_group, e.instructions 
         FROM workout_sets ws 
         JOIN exercises e ON ws.exercise_id = e.id 
         WHERE ws.session_id = ? 
         ORDER BY ws.exercise_id, ws.set_number`,
      )
      .all(id)

    // Group by exercise
    const exerciseGroups: Record<number, any> = {}
    ;(sets as any[]).forEach((set) => {
      if (!exerciseGroups[set.exercise_id]) {
        exerciseGroups[set.exercise_id] = {
          exercise_id: set.exercise_id,
          exercise_name: set.exercise_name,
          muscle_group: set.muscle_group,
          instructions: set.instructions,
          sets: [],
        }
      }
      exerciseGroups[set.exercise_id].sets.push(set)
    })

    // Get last session data for each exercise
    const exercisesWithHistory = await Promise.all(
      Object.values(exerciseGroups).map(async (group: any) => {
        const lastSession = db
          .prepare(
            `SELECT ws.*, wks.start_time 
             FROM workout_sets ws 
             JOIN workout_sessions wks ON ws.session_id = wks.id 
             WHERE ws.exercise_id = ? AND wks.user_id = ? AND wks.id != ? AND ws.completed = 1
             ORDER BY wks.start_time DESC 
             LIMIT 10`,
          )
          .all(group.exercise_id, user.id, id) as any[]

        return {
          ...group,
          lastSession:
            lastSession.length > 0
              ? {
                  date: lastSession[0].start_time,
                  sets: lastSession,
                }
              : null,
        }
      }),
    )

    return NextResponse.json({
      workout,
      exercises: exercisesWithHistory,
    })
  } catch (error) {
    console.error("Workout fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch workout" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { name, notes, end_time } = await req.json()

    const db = getDb()

    const existing = db.prepare("SELECT * FROM workout_sessions WHERE id = ? AND user_id = ?").get(id, user.id)
    if (!existing) {
      return NextResponse.json({ error: "Workout not found" }, { status: 404 })
    }

    db.prepare("UPDATE workout_sessions SET name = ?, notes = ?, end_time = ? WHERE id = ?").run(
      name,
      notes || null,
      end_time || null,
      id,
    )

    const workout = db.prepare("SELECT * FROM workout_sessions WHERE id = ?").get(id)

    return NextResponse.json({ workout })
  } catch (error) {
    console.error("Workout update error:", error)
    return NextResponse.json({ error: "Failed to update workout" }, { status: 500 })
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

    const existing = db.prepare("SELECT * FROM workout_sessions WHERE id = ? AND user_id = ?").get(id, user.id)
    if (!existing) {
      return NextResponse.json({ error: "Workout not found" }, { status: 404 })
    }

    db.prepare("DELETE FROM workout_sessions WHERE id = ?").run(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Workout delete error:", error)
    return NextResponse.json({ error: "Failed to delete workout" }, { status: 500 })
  }
}
