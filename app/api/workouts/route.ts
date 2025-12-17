import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function GET(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const limit = Number.parseInt(searchParams.get("limit") || "20")
    const offset = Number.parseInt(searchParams.get("offset") || "0")

    const db = getDb()

    const workouts = db
      .prepare(
        `SELECT ws.*, pd.name as day_name, p.name as program_name 
         FROM workout_sessions ws 
         LEFT JOIN program_days pd ON ws.program_day_id = pd.id 
         LEFT JOIN programs p ON pd.program_id = p.id 
         WHERE ws.user_id = ? 
         ORDER BY ws.start_time DESC 
         LIMIT ? OFFSET ?`,
      )
      .all(user.id, limit, offset) as any[]

    // Get sets for each workout
    const workoutsWithSets = workouts
      .map((workout) => {
        const sets = db
          .prepare(
            `SELECT ws.*, e.name as exercise_name, e.muscle_group 
             FROM workout_sets ws 
             JOIN exercises e ON ws.exercise_id = e.id 
             WHERE ws.session_id = ? 
             ORDER BY ws.exercise_id, ws.set_number`,
          )
          .all(workout.id)

        // Group sets by exercise
        const exerciseGroups: Record<number, any> = {}
        sets.forEach((set: any) => {
          if (!exerciseGroups[set.exercise_id]) {
            exerciseGroups[set.exercise_id] = {
              exercise_id: set.exercise_id,
              exercise_name: set.exercise_name,
              muscle_group: set.muscle_group,
              sets: [],
            }
          }
          exerciseGroups[set.exercise_id].sets.push(set)
        })

        return {
          ...workout,
          exercises: Object.values(exerciseGroups),
        }
      })
      .filter((workout) => workout.exercises.length > 0)

   const total = db
  .prepare(
    `SELECT COUNT(DISTINCT ws.id) as count
     FROM workout_sessions ws
     JOIN workout_sets s ON s.session_id = ws.id
     WHERE ws.user_id = ?`,
  )
  .get(user.id) as { count: number }

    return NextResponse.json({ workouts: workoutsWithSets, total: total.count })
  } catch (error) {
    console.error("Workouts fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch workouts" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { program_day_id, name } = await req.json()

    const db = getDb()

    const result = db
      .prepare("INSERT INTO workout_sessions (user_id, program_day_id, name, start_time) VALUES (?, ?, ?, ?)")
      .run(user.id, program_day_id || null, name || null, new Date().toISOString())

    const workout = db.prepare("SELECT * FROM workout_sessions WHERE id = ?").get(result.lastInsertRowid)

    // If starting from a program day, pre-populate exercises
    if (program_day_id) {
      const programExercises = db
        .prepare(
          `SELECT pe.*, e.name, e.muscle_group 
           FROM program_exercises pe 
           JOIN exercises e ON pe.exercise_id = e.id 
           WHERE pe.day_id = ? 
           ORDER BY pe.exercise_order`,
        )
        .all(program_day_id) as any[]

      // Pre-create sets for each exercise
      const insertSet = db.prepare(
        `INSERT INTO workout_sets (session_id, exercise_id, set_number, reps, weight, completed) 
         VALUES (?, ?, ?, NULL, NULL, 0)`,
      )

      for (const ex of programExercises) {
        for (let i = 1; i <= ex.sets; i++) {
          insertSet.run(result.lastInsertRowid, ex.exercise_id, i)
        }
      }
    }

    return NextResponse.json({ workout })
  } catch (error) {
    console.error("Workout create error:", error)
    return NextResponse.json({ error: "Failed to create workout" }, { status: 500 })
  }
}
