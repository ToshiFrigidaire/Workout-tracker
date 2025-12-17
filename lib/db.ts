import Database from "better-sqlite3"
import path from "path"
import bcrypt from "bcryptjs"

const dbPath = path.join(process.cwd(), "workout-tracker.db")

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(dbPath)
    // Enable foreign key support
    db.pragma("foreign_keys = ON")
    db.pragma("journal_mode = WAL")
    initializeDatabase(db)
  }
  return db
}

function initializeDatabase(db: Database.Database) {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)

  // Exercises table
  db.exec(`
    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      muscle_group TEXT NOT NULL,
      instructions TEXT,
      media_url TEXT,
      user_id INTEGER,
      is_custom INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `)

  // Programs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `)

  // Program days table
  db.exec(`
    CREATE TABLE IF NOT EXISTS program_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      day_order INTEGER NOT NULL,
      FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
    )
  `)

  // Program exercises table
  db.exec(`
    CREATE TABLE IF NOT EXISTS program_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      exercise_order INTEGER NOT NULL,
      sets INTEGER DEFAULT 3,
      reps TEXT DEFAULT '8-12',
      notes TEXT,
      superset_group INTEGER,
      FOREIGN KEY (day_id) REFERENCES program_days(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES exercises(id)
    )
  `)

  // Workout sessions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS workout_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      program_day_id INTEGER,
      name TEXT,
      start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      end_time DATETIME,
      notes TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (program_day_id) REFERENCES program_days(id)
    )
  `)

  // Workout sets table
  db.exec(`
    CREATE TABLE IF NOT EXISTS workout_sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      set_number INTEGER NOT NULL,
      reps INTEGER,
      weight REAL,
      rpe REAL,
      completed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES exercises(id)
    )
  `)

  // Sessions table for auth
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at DATETIME NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `)

  // Seed default exercises if none exist
  const exerciseCount = db.prepare("SELECT COUNT(*) as count FROM exercises WHERE user_id IS NULL").get() as {
    count: number
  }
  if (exerciseCount.count === 0) {
    seedDefaultExercises(db)
  }
}

function seedDefaultExercises(db: Database.Database) {
  const exercises = [
    // Chest
    {
      name: "Bench Press",
      muscle_group: "Chest",
      instructions:
        "Lie on a flat bench, grip the barbell slightly wider than shoulder-width, lower to chest, press up.",
    },
    {
      name: "Incline Dumbbell Press",
      muscle_group: "Chest",
      instructions: "Set bench to 30-45 degrees, press dumbbells up from chest level.",
    },
    {
      name: "Cable Flyes",
      muscle_group: "Chest",
      instructions: "Stand between cables, bring handles together in front of chest with slight bend in elbows.",
    },
    {
      name: "Push-ups",
      muscle_group: "Chest",
      instructions: "Hands shoulder-width apart, lower body until chest nearly touches floor, push back up.",
    },
    {
      name: "Dips",
      muscle_group: "Chest",
      instructions: "Lean forward slightly on parallel bars, lower body until upper arms are parallel to floor.",
    },
    // Back
    {
      name: "Deadlift",
      muscle_group: "Back",
      instructions: "Stand with feet hip-width, grip barbell, keep back straight, lift by extending hips and knees.",
    },
    {
      name: "Barbell Row",
      muscle_group: "Back",
      instructions: "Bend at hips, pull barbell to lower chest, squeeze shoulder blades together.",
    },
    {
      name: "Pull-ups",
      muscle_group: "Back",
      instructions: "Hang from bar with overhand grip, pull body up until chin clears bar.",
    },
    {
      name: "Lat Pulldown",
      muscle_group: "Back",
      instructions: "Pull bar down to upper chest, squeeze lats, control the return.",
    },
    {
      name: "Seated Cable Row",
      muscle_group: "Back",
      instructions: "Sit upright, pull handle to midsection, squeeze shoulder blades.",
    },
    // Shoulders
    {
      name: "Overhead Press",
      muscle_group: "Shoulders",
      instructions: "Press barbell or dumbbells overhead from shoulder level, fully extend arms.",
    },
    {
      name: "Lateral Raises",
      muscle_group: "Shoulders",
      instructions: "Raise dumbbells to sides until arms are parallel to floor.",
    },
    {
      name: "Face Pulls",
      muscle_group: "Shoulders",
      instructions: "Pull rope attachment to face level, externally rotate shoulders.",
    },
    {
      name: "Rear Delt Flyes",
      muscle_group: "Shoulders",
      instructions: "Bend forward, raise dumbbells to sides, squeeze rear delts.",
    },
    // Arms
    {
      name: "Barbell Curl",
      muscle_group: "Arms",
      instructions: "Curl barbell from thighs to shoulders, keep elbows stationary.",
    },
    {
      name: "Tricep Pushdown",
      muscle_group: "Arms",
      instructions: "Push cable attachment down until arms are fully extended.",
    },
    {
      name: "Hammer Curls",
      muscle_group: "Arms",
      instructions: "Curl dumbbells with neutral grip (palms facing each other).",
    },
    {
      name: "Skull Crushers",
      muscle_group: "Arms",
      instructions: "Lie on bench, lower barbell to forehead, extend arms back up.",
    },
    // Legs
    {
      name: "Squat",
      muscle_group: "Legs",
      instructions: "Bar on upper back, squat down until thighs are parallel, stand back up.",
    },
    {
      name: "Romanian Deadlift",
      muscle_group: "Legs",
      instructions: "Hinge at hips with slight knee bend, lower weight along legs, feel hamstring stretch.",
    },
    { name: "Leg Press", muscle_group: "Legs", instructions: "Press platform away by extending knees and hips." },
    { name: "Leg Curl", muscle_group: "Legs", instructions: "Curl weight toward glutes, squeeze hamstrings at top." },
    { name: "Leg Extension", muscle_group: "Legs", instructions: "Extend legs until straight, squeeze quads at top." },
    { name: "Calf Raises", muscle_group: "Legs", instructions: "Rise onto toes, pause at top, lower with control." },
    // Core
    { name: "Plank", muscle_group: "Core", instructions: "Hold body in straight line on forearms and toes." },
    {
      name: "Cable Crunch",
      muscle_group: "Core",
      instructions: "Kneel below cable, crunch down bringing elbows toward knees.",
    },
    {
      name: "Hanging Leg Raise",
      muscle_group: "Core",
      instructions: "Hang from bar, raise legs until parallel to floor.",
    },
    {
      name: "Russian Twists",
      muscle_group: "Core",
      instructions: "Sit with feet elevated, rotate torso side to side with weight.",
    },
  ]

  const stmt = db.prepare("INSERT INTO exercises (name, muscle_group, instructions) VALUES (?, ?, ?)")
  for (const ex of exercises) {
    stmt.run(ex.name, ex.muscle_group, ex.instructions)
  }
}

// Auth helper functions
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function generateSessionId(): string {
  return crypto.randomUUID()
}
