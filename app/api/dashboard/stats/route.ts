import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function GET() {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = getDb()

    const totalWorkouts = db
  .prepare(
    `SELECT COUNT(DISTINCT ws.id) as count
     FROM workout_sessions ws
     JOIN workout_sets s ON s.session_id = ws.id
     WHERE ws.user_id = ?`,
  )
  .get(user.id) as { count: number }

    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const thisWeek = db
  .prepare(
    `SELECT COUNT(DISTINCT ws.id) as count
     FROM workout_sessions ws
     JOIN workout_sets s ON s.session_id = ws.id
     WHERE ws.user_id = ? AND ws.start_time > ?`,
  )
  .get(user.id, weekAgo) as { count: number }

    const totalExercises = db.prepare("SELECT COUNT(*) as count FROM exercises").get() as { count: number }

    const totalPrograms = db.prepare("SELECT COUNT(*) as count FROM programs WHERE user_id = ?").get(user.id) as {
      count: number
    }

    const lastWorkout = db
      .prepare(
        "SELECT name, start_time as date FROM workout_sessions WHERE user_id = ? ORDER BY start_time DESC LIMIT 1",
      )
      .get(user.id) as { name: string; date: string } | undefined

    return NextResponse.json({
      totalWorkouts: totalWorkouts.count,
      thisWeek: thisWeek.count,
      totalExercises: totalExercises.count,
      totalPrograms: totalPrograms.count,
      lastWorkout: lastWorkout || null,
    })
  } catch (error) {
    console.error("Dashboard stats error:", error)
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 })
  }
}
