"use client"

import type React from "react"

import { useEffect, useState, use } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ArrowLeft, Plus, Trash2, Pencil, Play, Loader2, ChevronDown, ChevronUp, Search } from "lucide-react"
import type { Program, ProgramDay, Exercise } from "@/lib/types"

interface ProgramExerciseWithDetails {
  id: number
  day_id: number
  exercise_id: number
  exercise_order: number
  sets: number
  reps: string
  notes: string | null
  superset_group: number | null
  name: string
  muscle_group: string
  instructions: string | null
}

interface DayWithExercises extends ProgramDay {
  exercises: ProgramExerciseWithDetails[]
}

const muscleGroupColors: Record<string, string> = {
  Chest: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  Back: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  Shoulders: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Arms: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Legs: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  Core: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
}

export default function ProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const router = useRouter()
  const [program, setProgram] = useState<Program | null>(null)
  const [days, setDays] = useState<DayWithExercises[]>([])
  const [loading, setLoading] = useState(true)
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [exerciseSearch, setExerciseSearch] = useState("")

  // Dialog states
  const [isDayDialogOpen, setIsDayDialogOpen] = useState(false)
  const [isExerciseSheetOpen, setIsExerciseSheetOpen] = useState(false)
  const [editingDay, setEditingDay] = useState<DayWithExercises | null>(null)
  const [selectedDayId, setSelectedDayId] = useState<number | null>(null)
  const [dayName, setDayName] = useState("")
  const [saving, setSaving] = useState(false)
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set())

  const fetchProgram = async () => {
    try {
      const res = await fetch(`/api/programs/${resolvedParams.id}`)
      if (!res.ok) {
        router.push("/programs")
        return
      }
      const data = await res.json()
      setProgram(data.program)
      setDays(data.days || [])
      // Expand all days by default
      setExpandedDays(new Set(data.days?.map((d: DayWithExercises) => d.id) || []))
    } catch (error) {
      console.error("Failed to fetch program:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchExercises = async () => {
    try {
      const params = new URLSearchParams()
      if (exerciseSearch) params.set("search", exerciseSearch)
      const res = await fetch(`/api/exercises?${params}`)
      const data = await res.json()
      setExercises(data.exercises || [])
    } catch (error) {
      console.error("Failed to fetch exercises:", error)
    }
  }

  useEffect(() => {
    fetchProgram()
  }, [resolvedParams.id])

  useEffect(() => {
    if (isExerciseSheetOpen) {
      const debounce = setTimeout(fetchExercises, 300)
      return () => clearTimeout(debounce)
    }
  }, [isExerciseSheetOpen, exerciseSearch])

  const toggleDayExpanded = (dayId: number) => {
    setExpandedDays((prev) => {
      const next = new Set(prev)
      if (next.has(dayId)) {
        next.delete(dayId)
      } else {
        next.add(dayId)
      }
      return next
    })
  }

  const handleAddDay = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      if (editingDay) {
        await fetch(`/api/programs/days/${editingDay.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: dayName }),
        })
      } else {
        await fetch(`/api/programs/${resolvedParams.id}/days`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: dayName }),
        })
      }

      setIsDayDialogOpen(false)
      setEditingDay(null)
      setDayName("")
      fetchProgram()
    } catch (error) {
      console.error("Failed to save day:", error)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteDay = async (dayId: number) => {
    if (!confirm("Are you sure you want to delete this day?")) return
    try {
      await fetch(`/api/programs/days/${dayId}`, { method: "DELETE" })
      fetchProgram()
    } catch (error) {
      console.error("Failed to delete day:", error)
    }
  }

  const handleAddExercise = async (exercise: Exercise) => {
    if (!selectedDayId) return

    try {
      await fetch(`/api/programs/days/${selectedDayId}/exercises`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exercise_id: exercise.id }),
      })
      fetchProgram()
    } catch (error) {
      console.error("Failed to add exercise:", error)
    }
  }

  const handleDeleteExercise = async (exerciseId: number) => {
    try {
      await fetch(`/api/programs/exercises/${exerciseId}`, { method: "DELETE" })
      fetchProgram()
    } catch (error) {
      console.error("Failed to delete exercise:", error)
    }
  }

  const handleMoveExercise = async (dayId: number, exerciseId: number, direction: "up" | "down") => {
    const day = days.find((d) => d.id === dayId)
    if (!day) return

    const exercises = [...day.exercises]
    const index = exercises.findIndex((e) => e.id === exerciseId)
    if (index === -1) return

    const newIndex = direction === "up" ? index - 1 : index + 1
    if (newIndex < 0 || newIndex >= exercises.length) return
    ;[exercises[index], exercises[newIndex]] = [exercises[newIndex], exercises[index]]

    try {
      await fetch(`/api/programs/days/${dayId}/exercises`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exercises: exercises.map((e) => ({ id: e.id })) }),
      })
      fetchProgram()
    } catch (error) {
      console.error("Failed to reorder exercises:", error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!program) {
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/programs">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{program.name}</h1>
          {program.description && <p className="text-muted-foreground">{program.description}</p>}
        </div>
        <Button onClick={() => setIsDayDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Day
        </Button>
      </div>

      {/* Days Grid */}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {days.map((day) => (
          <Card key={day.id}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 cursor-pointer" onClick={() => toggleDayExpanded(day.id)}>
                  {expandedDays.has(day.id) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  {day.name}
                </CardTitle>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditingDay(day)
                      setDayName(day.name)
                      setIsDayDialogOpen(true)
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDeleteDay(day.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            {expandedDays.has(day.id) && (
              <CardContent className="space-y-2">
                {day.exercises.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No exercises yet</p>
                ) : (
                  <div className="space-y-2">
                    {day.exercises.map((exercise, index) => (
                      <div key={exercise.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 group">
                        <div className="flex flex-col gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            disabled={index === 0}
                            onClick={() => handleMoveExercise(day.id, exercise.id, "up")}
                          >
                            <ChevronUp className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            disabled={index === day.exercises.length - 1}
                            onClick={() => handleMoveExercise(day.id, exercise.id, "down")}
                          >
                            <ChevronDown className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{exercise.name}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Badge
                              variant="secondary"
                              className={`text-xs ${muscleGroupColors[exercise.muscle_group] || ""}`}
                            >
                              {exercise.muscle_group}
                            </Badge>
                            <span>
                              {exercise.sets} × {exercise.reps}
                            </span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => handleDeleteExercise(exercise.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <Button
                  variant="outline"
                  className="w-full mt-2 bg-transparent"
                  onClick={() => {
                    setSelectedDayId(day.id)
                    setIsExerciseSheetOpen(true)
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Exercise
                </Button>
                <Button variant="default" className="w-full" asChild>
                  <Link href={`/workout?dayId=${day.id}`}>
                    <Play className="mr-2 h-4 w-4" />
                    Start Workout
                  </Link>
                </Button>
              </CardContent>
            )}
          </Card>
        ))}
      </div>

      {days.length === 0 && (
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <h3 className="text-lg font-medium">No days yet</h3>
          <p className="text-muted-foreground mb-4">Add days to your program to get started</p>
          <Button onClick={() => setIsDayDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Day
          </Button>
        </Card>
      )}

      {/* Add/Edit Day Dialog */}
      <Dialog open={isDayDialogOpen} onOpenChange={setIsDayDialogOpen}>
        <DialogContent>
          <form onSubmit={handleAddDay}>
            <DialogHeader>
              <DialogTitle>{editingDay ? "Edit Day" : "Add New Day"}</DialogTitle>
              <DialogDescription>
                Give your workout day a name like &quot;Push Day&quot; or &quot;Leg Day&quot;.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Label htmlFor="dayName">Day Name</Label>
              <Input
                id="dayName"
                value={dayName}
                onChange={(e) => setDayName(e.target.value)}
                placeholder="e.g., Push Day"
                className="mt-2"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDayDialogOpen(false)
                  setEditingDay(null)
                  setDayName("")
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingDay ? "Update" : "Add"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Exercise Sheet */}
      <Sheet open={isExerciseSheetOpen} onOpenChange={setIsExerciseSheetOpen}>
        <SheetContent className="sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Add Exercise</SheetTitle>
            <SheetDescription>Select an exercise to add to this day.</SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search exercises..."
                value={exerciseSearch}
                onChange={(e) => setExerciseSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="space-y-2 max-h-[60vh] overflow-auto">
              {exercises.map((exercise) => (
                <button
                  type="button"
                  key={exercise.id}
                  className="w-full p-3 rounded-lg border text-left hover:bg-accent transition-colors"
                  onClick={() => {
                    handleAddExercise(exercise)
                    setIsExerciseSheetOpen(false)
                    setExerciseSearch("")
                  }}
                >
                  <p className="font-medium">{exercise.name}</p>
                  <Badge className={`mt-1 ${muscleGroupColors[exercise.muscle_group] || ""}`}>
                    {exercise.muscle_group}
                  </Badge>
                </button>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
