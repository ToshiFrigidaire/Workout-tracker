import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export async function GET() {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = getDb()

    // Daily workout frequency (last 30 days)
    const dailyWorkouts = [];
    try {
      // Get the last 30 days of data
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
      
      // Format date for SQLite
      const formatDateForSQL = (date: Date) => {
        return date.toISOString().split('T')[0];
      };
      
      // Get all workout sessions in the last 30 days
      const workouts = db.prepare(
        `SELECT 
          id,
          start_time
        FROM workout_sessions 
        WHERE user_id = ? 
          AND date(start_time) >= date(?)
        ORDER BY start_time`
      ).all(user.id, formatDateForSQL(thirtyDaysAgo));
      
      console.log(`Found ${workouts.length} workouts in the last 30 days`);
      
      // Group by date
      const workoutsByDate: Record<string, number> = {};
      workouts.forEach(workout => {
        if (!workout.start_time) return;
        const date = new Date(workout.start_time).toISOString().split('T')[0];
        workoutsByDate[date] = (workoutsByDate[date] || 0) + 1;
      });
      
      // Generate array for the last 30 days
      for (let i = 0; i < 30; i++) {
        const date = new Date();
        date.setDate(date.getDate() - (29 - i));
        const dateStr = date.toISOString().split('T')[0];
        
        dailyWorkouts.push({
          date: dateStr,
          count: workoutsByDate[dateStr] || 0
        });
      }
      
      console.log('Daily workouts data prepared:', dailyWorkouts);
    } catch (error) {
      console.error('Error preparing daily workouts data:', error);
      // Return empty array if there's an error
      return [];
    }

    // Muscle group distribution (last 30 days)
    const muscleGroupDist = db
      .prepare(
        `SELECT 
          e.muscle_group,
          COUNT(DISTINCT ws.id) as sets_count
        FROM workout_sets ws
        JOIN exercises e ON ws.exercise_id = e.id
        JOIN workout_sessions wks ON ws.session_id = wks.id
        WHERE wks.user_id = ? AND wks.start_time > date('now', '-30 days') AND ws.completed = 1
        GROUP BY e.muscle_group
        ORDER BY sets_count DESC`,
      )
      .all(user.id) as { muscle_group: string; sets_count: number }[]

    // Personal records
    const prs = db
      .prepare(
        `SELECT 
          e.id as exercise_id,
          e.name as exercise_name,
          MAX(ws.weight) as max_weight,
          MAX(ws.reps) as max_reps
        FROM workout_sets ws
        JOIN exercises e ON ws.exercise_id = e.id
        JOIN workout_sessions wks ON ws.session_id = wks.id
        WHERE wks.user_id = ? AND ws.completed = 1 AND ws.weight > 0
        GROUP BY e.id
        ORDER BY max_weight DESC
        LIMIT 10`,
      )
      .all(user.id) as { exercise_id: number; exercise_name: string; max_weight: number; max_reps: number }[]

    // Workout calendar data (last 90 days)
    const calendarData = db
      .prepare(
        `SELECT 
          date(start_time) as date,
          COUNT(*) as count
        FROM workout_sessions 
        WHERE user_id = ? AND start_time > date('now', '-90 days')
        GROUP BY date(start_time)`,
      )
      .all(user.id) as { date: string; count: number }[]

    // Total volume over time (last 30 days)
    const volumeDataRaw = db
      .prepare(
        `SELECT 
          date(wks.start_time) as date,
          ROUND(COALESCE(SUM(ws.weight * ws.reps), 0), 2) as total_volume
        FROM workout_sets ws
        JOIN workout_sessions wks ON ws.session_id = wks.id
        WHERE wks.user_id = ? 
          AND wks.start_time > date('now', '-30 days') 
          AND ws.completed = 1
          AND ws.weight IS NOT NULL 
          AND ws.reps IS NOT NULL
          AND ws.weight > 0
          AND ws.reps > 0
        GROUP BY date(wks.start_time)
        ORDER BY date`,
      )
      .all(user.id) as { date: string; total_volume: number }[]

    // Fill in missing dates with 0 volume
    const volumeData = Array.from({ length: 30 }, (_, i) => {
      const date = new Date()
      date.setDate(date.getDate() - (29 - i))
      const dateStr = date.toISOString().split('T')[0]
      const existing = volumeDataRaw.find(d => d.date === dateStr)
      return {
        date: dateStr,
        total_volume: existing ? Number(existing.total_volume) : 0
      }
    })
    
    console.log('[Analytics] Volume data sample:', volumeData.slice(0, 5))

    // Exercise progress for top exercises
    const topExercises = db
      .prepare(
        `SELECT DISTINCT e.id, e.name
        FROM workout_sets ws
        JOIN exercises e ON ws.exercise_id = e.id
        JOIN workout_sessions wks ON ws.session_id = wks.id
        WHERE wks.user_id = ? AND ws.completed = 1 AND ws.weight > 0
        GROUP BY e.id
        ORDER BY COUNT(*) DESC
        LIMIT 5`,
      )
      .all(user.id) as { id: number; name: string }[]

    const exerciseProgress: Record<string, { date: string; weight: number }[]> = {}

    for (const ex of topExercises) {
      const progress = db
        .prepare(
          `SELECT 
            date(wks.start_time) as date,
            MAX(ws.weight) as weight
          FROM workout_sets ws
          JOIN workout_sessions wks ON ws.session_id = wks.id
          WHERE wks.user_id = ? AND ws.exercise_id = ? AND ws.completed = 1 AND ws.weight > 0
          GROUP BY date(wks.start_time)
          ORDER BY date
          LIMIT 20`,
        )
        .all(user.id, ex.id) as { date: string; weight: number }[]

      exerciseProgress[ex.name] = progress
    }

    // Summary stats
    const totalWorkouts = db
  .prepare(
    `SELECT COUNT(DISTINCT ws.id) as count
     FROM workout_sessions ws
     JOIN workout_sets s ON s.session_id = ws.id
     WHERE ws.user_id = ?`,
  )
  .get(user.id) as { count: number }

    const totalSets = db
      .prepare(
        `SELECT COUNT(*) as count 
        FROM workout_sets ws 
        JOIN workout_sessions wks ON ws.session_id = wks.id 
        WHERE wks.user_id = ? AND ws.completed = 1`,
      )
      .get(user.id) as { count: number }

    const totalVolume = db
      .prepare(
        `SELECT ROUND(COALESCE(SUM(ws.weight * ws.reps), 0), 2) as volume 
        FROM workout_sets ws 
        JOIN workout_sessions wks ON ws.session_id = wks.id 
        WHERE wks.user_id = ? 
          AND ws.completed = 1
          AND ws.weight IS NOT NULL 
          AND ws.reps IS NOT NULL
          AND ws.weight > 0
          AND ws.reps > 0`,
      )
      .get(user.id) as { volume: number | null }

    return NextResponse.json({
      dailyWorkouts,
      muscleGroupDist,
      prs,
      calendarData,
      volumeData,
      exerciseProgress,
      summary: {
        totalWorkouts: totalWorkouts.count,
        totalSets: totalSets.count,
        totalVolume: totalVolume.volume || 0,
      },
    })
  } catch (error) {
    console.error("Analytics error:", error)
    return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 })
  }
}
