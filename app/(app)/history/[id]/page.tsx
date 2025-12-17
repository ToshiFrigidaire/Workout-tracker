"use client"

import { useEffect, useState, use } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Calendar, Clock, Dumbbell, Download, Repeat, Loader2 } from "lucide-react"

interface WorkoutSet {
  set_number: number
  weight: number | null
  reps: number | null
  rpe: number | null
  completed: number
}

interface ExerciseWithSets {
  exercise_id: number
  exercise_name: string
  muscle_group: string
  sets: WorkoutSet[]
}

interface Workout {
  id: number
  name: string | null
  start_time: string
  end_time: string | null
  notes: string | null
  day_name?: string
  program_name?: string
  program_day_id?: number
}

const muscleGroupColors: Record<string, string> = {
  Chest: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  Back: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  Shoulders: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Arms: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Legs: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  Core: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
}

export default function WorkoutDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const router = useRouter()
  const [workout, setWorkout] = useState<Workout | null>(null)
  const [exercises, setExercises] = useState<ExerciseWithSets[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchWorkout = async () => {
      try {
        const res = await fetch(`/api/workouts/${resolvedParams.id}`)
        if (!res.ok) {
          router.push("/history")
          return
        }
        const data = await res.json()
        setWorkout(data.workout)
        setExercises(data.exercises || [])
      } catch (error) {
        console.error("Failed to fetch workout:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchWorkout()
  }, [resolvedParams.id, router])

  const formatDuration = (start: string, end: string | null) => {
    if (!end) return "In progress"
    const diff = new Date(end).getTime() - new Date(start).getTime()
    const mins = Math.floor(diff / 60000)
    const hours = Math.floor(mins / 60)
    if (hours > 0) return `${hours}h ${mins % 60}m`
    return `${mins}m`
  }

  const exportToCSV = () => {
    if (!workout) return
    const headers = ["Exercise", "Muscle Group", "Set", "Weight (kg)", "Reps", "RPE"]
    const rows = exercises.flatMap((ex) =>
      ex.sets
        .filter((s) => s.completed)
        .map((set) => [
          ex.exercise_name,
          ex.muscle_group,
          set.set_number,
          set.weight || 0,
          set.reps || 0,
          set.rpe || "",
        ]),
    )

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `workout-${workout.id}.csv`
    a.click()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!workout) return null

  const completedSets = exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.completed).length, 0)
  const totalVolume = exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).reduce((sum, s) => sum + (s.weight || 0) * (s.reps || 0), 0),
    0,
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/history">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{workout.name || workout.day_name || "Workout"}</h1>
          {workout.program_name && <p className="text-muted-foreground">{workout.program_name}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={exportToCSV}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          {workout.program_day_id && (
            <Button asChild>
              <Link href={`/workout?dayId=${workout.program_day_id}`}>
                <Repeat className="mr-2 h-4 w-4" />
                Repeat Workout
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Date</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">
                {new Date(workout.start_time).toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Duration</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{formatDuration(workout.start_time, workout.end_time)}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sets Completed</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{completedSets}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Volume</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="font-medium">{totalVolume.toLocaleString()} kg</span>
          </CardContent>
        </Card>
      </div>

      {/* Exercise Details */}
      <div className="space-y-4">
        {exercises.map((ex) => (
          <Card key={ex.exercise_id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{ex.exercise_name}</CardTitle>
                <Badge className={muscleGroupColors[ex.muscle_group] || ""}>{ex.muscle_group}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Set</TableHead>
                    <TableHead className="text-right">Weight (kg)</TableHead>
                    <TableHead className="text-right">Reps</TableHead>
                    <TableHead className="text-right">RPE</TableHead>
                    <TableHead className="text-right">Volume</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ex.sets
                    .filter((s) => s.completed)
                    .map((set) => (
                      <TableRow key={set.set_number}>
                        <TableCell>{set.set_number}</TableCell>
                        <TableCell className="text-right">{set.weight || "-"}</TableCell>
                        <TableCell className="text-right">{set.reps || "-"}</TableCell>
                        <TableCell className="text-right">{set.rpe || "-"}</TableCell>
                        <TableCell className="text-right">
                          {set.weight && set.reps ? (set.weight * set.reps).toLocaleString() : "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>

      {workout.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap">{workout.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
