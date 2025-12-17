"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Calendar, Clock, Dumbbell, ChevronRight, Trash2, Download, Loader2 } from "lucide-react"

interface WorkoutExercise {
  exercise_id: number
  exercise_name: string
  muscle_group: string
  sets: { reps: number; weight: number; completed: number }[]
}

interface Workout {
  id: number
  name: string | null
  start_time: string
  end_time: string | null
  day_name?: string
  program_name?: string
  exercises: WorkoutExercise[]
}

const muscleGroupColors: Record<string, string> = {
  Chest: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  Back: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  Shoulders: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Arms: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Legs: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  Core: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
}

export default function HistoryPage() {
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)

  const fetchWorkouts = async () => {
    try {
      const res = await fetch("/api/workouts")
      const data = await res.json()
      setWorkouts(data.workouts || [])
      setTotal(data.total || 0)
    } catch (error) {
      console.error("Failed to fetch workouts:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchWorkouts()
  }, [])

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this workout?")) return
    try {
      await fetch(`/api/workouts/${id}`, { method: "DELETE" })
      fetchWorkouts()
    } catch (error) {
      console.error("Failed to delete workout:", error)
    }
  }

  const exportToCSV = (workout: Workout) => {
    const headers = ["Exercise", "Muscle Group", "Set", "Weight (kg)", "Reps"]
    const rows = workout.exercises.flatMap((ex) =>
      ex.sets
        .filter((s) => s.completed)
        .map((set, i) => [ex.exercise_name, ex.muscle_group, i + 1, set.weight || 0, set.reps || 0]),
    )

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `workout-${workout.id}.csv`
    a.click()
  }

  const formatDuration = (start: string, end: string | null) => {
    if (!end) return "In progress"
    const diff = new Date(end).getTime() - new Date(start).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return `${mins}m`
    return `${Math.floor(mins / 60)}h ${mins % 60}m`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Workout History</h1>
          <p className="text-muted-foreground">{total} total workouts</p>
        </div>
      </div>

      {workouts.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No workouts yet</h3>
          <p className="text-muted-foreground mb-4">Start your first workout to see it here</p>
          <Button asChild>
            <Link href="/workout">Start Workout</Link>
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {workouts.map((workout) => {
            const completedSets = workout.exercises.reduce(
              (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
              0,
            )
            const muscleGroups = [...new Set(workout.exercises.map((e) => e.muscle_group))]

            return (
              <Card key={workout.id} className="group">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        {workout.name || workout.day_name || "Workout"}
                        {workout.program_name && (
                          <Badge variant="secondary" className="text-xs">
                            {workout.program_name}
                          </Badge>
                        )}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-4 mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(workout.start_time).toLocaleDateString("en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(workout.start_time, workout.end_time)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Dumbbell className="h-3 w-3" />
                          {completedSets} sets
                        </span>
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" onClick={() => exportToCSV(workout)} title="Export CSV">
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(workout.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/history/${workout.id}`}>
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {muscleGroups.map((mg) => (
                      <Badge key={mg} className={muscleGroupColors[mg] || ""}>
                        {mg}
                      </Badge>
                    ))}
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Exercise</TableHead>
                        <TableHead className="text-right">Best Set</TableHead>
                        <TableHead className="text-right">Sets</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {workout.exercises.slice(0, 5).map((ex) => {
                        const completedSets = ex.sets.filter((s) => s.completed)
                        const bestSet = completedSets.reduce(
                          (best, set) => ((set.weight || 0) > (best.weight || 0) ? set : best),
                          completedSets[0] || { weight: 0, reps: 0 },
                        )

                        return (
                          <TableRow key={ex.exercise_id}>
                            <TableCell className="font-medium">{ex.exercise_name}</TableCell>
                            <TableCell className="text-right">
                              {bestSet ? `${bestSet.weight || 0}kg × ${bestSet.reps || 0}` : "-"}
                            </TableCell>
                            <TableCell className="text-right">{completedSets.length}</TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                  {workout.exercises.length > 5 && (
                    <p className="text-sm text-muted-foreground mt-2 text-center">
                      +{workout.exercises.length - 5} more exercises
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
