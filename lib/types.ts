export interface User {
  id: number
  email: string
  name: string | null
}

export interface Exercise {
  id: number
  name: string
  muscle_group: string
  instructions: string | null
  media_url: string | null
  user_id: number | null
  is_custom: number
}

export interface Program {
  id: number
  name: string
  description: string | null
  user_id: number
  created_at: string
}

export interface ProgramDay {
  id: number
  program_id: number
  name: string
  day_order: number
}

export interface ProgramExercise {
  id: number
  day_id: number
  exercise_id: number
  exercise_order: number
  sets: number
  reps: string
  notes: string | null
  superset_group: number | null
  exercise?: Exercise
}

export interface WorkoutSession {
  id: number
  user_id: number
  program_day_id: number | null
  name: string | null
  start_time: string
  end_time: string | null
  notes: string | null
}

export interface WorkoutSet {
  id: number
  session_id: number
  exercise_id: number
  set_number: number
  reps: number | null
  weight: number | null
  rpe: number | null
  completed: number
}

export interface ExerciseWithSets {
  exercise: Exercise
  sets: WorkoutSet[]
  lastSession?: {
    sets: WorkoutSet[]
    date: string
  }
}
