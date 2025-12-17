"use client"

import { useEffect, useState, useCallback, useRef, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Search,
  Check,
  X,
  History,
  Loader2,
  Copy,
} from "lucide-react"
import type { Exercise } from "@/lib/types"

interface WorkoutSet {
  id: number
  session_id: number
  exercise_id: number
  set_number: number
  reps: number | null
  weight: number | null
  rpe: number | null
  completed: number
}

interface ExerciseWithSets {
  exercise_id: number
  exercise_name: string
  muscle_group: string
  instructions: string | null
  sets: WorkoutSet[]
  lastSession: {
    date: string
    sets: WorkoutSet[]
  } | null
}

interface Workout {
  id: number
  user_id: number
  program_day_id: number | null
  name: string | null
  start_time: string
  end_time: string | null
  notes: string | null
  day_name?: string
  program_name?: string
}

const muscleGroupColors: Record<string, string> = {
  Chest: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  Back: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  Shoulders: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Arms: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Legs: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  Core: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
}

function WorkoutContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dayId = searchParams.get("dayId")

  const [workout, setWorkout] = useState<Workout | null>(null)
  const [exercises, setExercises] = useState<ExerciseWithSets[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedExercises, setExpandedExercises] = useState<Set<number>>(new Set())
  const [elapsedTime, setElapsedTime] = useState(0)

  // Add exercise sheet
  const [isExerciseSheetOpen, setIsExerciseSheetOpen] = useState(false)
  const [availableExercises, setAvailableExercises] = useState<Exercise[]>([])
  const [exerciseSearch, setExerciseSearch] = useState("")

  // Finish dialog
  const [isFinishDialogOpen, setIsFinishDialogOpen] = useState(false)
  const [workoutName, setWorkoutName] = useState("")

  // Prevent multiple workout creation
  const isInitializingRef = useRef(false)
  const workoutIdRef = useRef<number | null>(null)

  // Debounced set updates
  const updateTimeouts = useRef<Map<number, NodeJS.Timeout>>(new Map())
  const pendingUpdates = useRef<Map<number, Partial<WorkoutSet>>>(new Map())

  const startWorkout = useCallback(async () => {
    try {
      console.log("Starting new workout with dayId:", dayId)
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ program_day_id: dayId || null }),
      })
      const data = await res.json()
      console.log("Workout created:", data.workout)
      return data.workout
    } catch (error) {
      console.error("Failed to start workout:", error)
      return null
    }
  }, [dayId])

  const fetchWorkout = useCallback(
    async (workoutId: number) => {
      try {
        const res = await fetch(`/api/workouts/${workoutId}`)
        const data = await res.json()
        setWorkout(data.workout)
        setExercises(data.exercises || [])

        // Expand all exercises by default
        const exerciseIds = data.exercises?.map((e: ExerciseWithSets) => e.exercise_id) || []
        setExpandedExercises(new Set(exerciseIds))
      } catch (error) {
        console.error("Failed to fetch workout:", error)
      } finally {
        setLoading(false)
      }
    },
    [setWorkout, setExercises, setExpandedExercises, setLoading],
  )

  useEffect(() => {
    const init = async () => {
      console.log("useEffect triggered with dayId:", dayId, "isInitializing:", isInitializingRef.current, "workoutId:", workoutIdRef.current)
      
      // Prevent multiple initializations
      if (isInitializingRef.current || workoutIdRef.current) {
        console.log("Skipping initialization - already in progress or completed")
        return
      }
      
      isInitializingRef.current = true
      console.log("Starting workout initialization...")
      
      try {
        const newWorkout = await startWorkout()
        if (newWorkout) {
          workoutIdRef.current = newWorkout.id
          console.log("Fetching workout data for ID:", newWorkout.id)
          fetchWorkout(newWorkout.id)
        } else {
          setLoading(false)
        }
      } finally {
        isInitializingRef.current = false
      }
    }
    init()
  }, [dayId])

  // Timer
  useEffect(() => {
    if (!workout) return
    const startTime = new Date(workout.start_time).getTime()
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [workout])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Clear all pending timeouts
      updateTimeouts.current.forEach(timeout => clearTimeout(timeout))
      updateTimeouts.current.clear()
      pendingUpdates.current.clear()
    }
  }, [])

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  const fetchAvailableExercises = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (exerciseSearch) params.set("search", exerciseSearch)
      const res = await fetch(`/api/exercises?${params}`)
      const data = await res.json()
      setAvailableExercises(data.exercises || [])
    } catch (error) {
      console.error("Failed to fetch exercises:", error)
    }
  }, [exerciseSearch])

  useEffect(() => {
    if (isExerciseSheetOpen) {
      const debounce = setTimeout(fetchAvailableExercises, 300)
      return () => clearTimeout(debounce)
    }
  }, [isExerciseSheetOpen, exerciseSearch, fetchAvailableExercises])

  const toggleExerciseExpanded = (exerciseId: number) => {
    setExpandedExercises((prev) => {
      const next = new Set(prev)
      if (next.has(exerciseId)) next.delete(exerciseId)
      else next.add(exerciseId)
      return next
    })
  }

  // API update function
  const updateSetAPI = async (setId: number, updates: Partial<WorkoutSet>) => {
    try {
      console.log("API: Updating set:", { setId, updates })
      
      const response = await fetch(`/api/workouts/sets/${setId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        const error = await response.json()
        console.error("API error:", error)
        return
      }

      const data = await response.json()
      console.log("Set updated successfully:", data)
    } catch (error) {
      console.error("Failed to update set:", error)
    }
  }

  // Debounced update function
  const updateSet = (setId: number, updates: Partial<WorkoutSet>) => {
    // Update local state immediately for better UX
    setExercises((prev) =>
      prev.map((ex) => ({
        ...ex,
        sets: ex.sets.map((set) => (set.id === setId ? { ...set, ...updates } : set)),
      })),
    )

    // Clear existing timeout
    const existingTimeout = updateTimeouts.current.get(setId)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
    }

    // Merge with pending updates
    const existing = pendingUpdates.current.get(setId) || {}
    const merged = { ...existing, ...updates }
    pendingUpdates.current.set(setId, merged)

    // Set new timeout for API call
    const timeout = setTimeout(() => {
      const finalUpdates = pendingUpdates.current.get(setId)
      if (finalUpdates) {
        updateSetAPI(setId, finalUpdates)
        pendingUpdates.current.delete(setId)
        updateTimeouts.current.delete(setId)
      }
    }, 500) // 500ms debounce

    updateTimeouts.current.set(setId, timeout)
  }

  // Flush all pending updates (for when finishing workout)
  const flushPendingUpdates = async () => {
    const promises: Promise<void>[] = []
    
    pendingUpdates.current.forEach((updates, setId) => {
      promises.push(updateSetAPI(setId, updates))
    })

    // Clear all timeouts and pending updates
    updateTimeouts.current.forEach(timeout => clearTimeout(timeout))
    updateTimeouts.current.clear()
    pendingUpdates.current.clear()

    // Wait for all updates to complete
    await Promise.all(promises)
  }

  const addSet = async (exerciseId: number) => {
    if (!workout) return
    try {
      const res = await fetch(`/api/workouts/${workout.id}/sets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exercise_id: exerciseId }),
      })
      const data = await res.json()

      setExercises((prev) =>
        prev.map((ex) => (ex.exercise_id === exerciseId ? { ...ex, sets: [...ex.sets, data.set] } : ex)),
      )
    } catch (error) {
      console.error("Failed to add set:", error)
    }
  }

  const deleteSet = async (setId: number, exerciseId: number) => {
    try {
      await fetch(`/api/workouts/sets/${setId}`, { method: "DELETE" })
      setExercises((prev) =>
        prev.map((ex) => (ex.exercise_id === exerciseId ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) } : ex)),
      )
    } catch (error) {
      console.error("Failed to delete set:", error)
    }
  }

  const duplicateSet = async (exerciseId: number, setToDuplicate: WorkoutSet) => {
    if (!workout) return
    try {
      const res = await fetch(`/api/workouts/${workout.id}/sets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exercise_id: exerciseId }),
      })
      const data = await res.json()

      // Update the new set with the duplicated values
      await updateSet(data.set.id, {
        reps: setToDuplicate.reps,
        weight: setToDuplicate.weight,
        rpe: setToDuplicate.rpe,
      })

      setExercises((prev) =>
        prev.map((ex) =>
          ex.exercise_id === exerciseId
            ? {
                ...ex,
                sets: [
                  ...ex.sets,
                  { ...data.set, reps: setToDuplicate.reps, weight: setToDuplicate.weight, rpe: setToDuplicate.rpe },
                ],
              }
            : ex,
        ),
      )
    } catch (error) {
      console.error("Failed to duplicate set:", error)
    }
  }

  const addExercise = async (exercise: Exercise) => {
    if (!workout) return
    try {
      const res = await fetch(`/api/workouts/${workout.id}/exercises`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exercise_id: exercise.id }),
      })
      const data = await res.json()

      setExercises((prev) => [
        ...prev,
        {
          exercise_id: exercise.id,
          exercise_name: exercise.name,
          muscle_group: exercise.muscle_group,
          instructions: exercise.instructions,
          sets: data.exercise.sets,
          lastSession: null,
        },
      ])
      setExpandedExercises((prev) => new Set([...prev, exercise.id]))
      setIsExerciseSheetOpen(false)
      setExerciseSearch("")
    } catch (error) {
      console.error("Failed to add exercise:", error)
    }
  }

  const [isFinishing, setIsFinishing] = useState(false);

// Replace the existing finishWorkout function with this:
const finishWorkout = async () => {
  if (!workout || isFinishing) return;
  setIsFinishing(true);
  
  try {
    // Flush any pending set updates before finishing
    await flushPendingUpdates();
    
    console.log("Finishing workout with exercises:", exercises);
    
    const response = await fetch(`/api/workouts/${workout.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: workoutName || workout.day_name || "Workout",
        end_time: new Date().toISOString(),
      }),
    });
    
    if (!response.ok) {
      const error = await response.json();
      console.error("Failed to finish workout:", error);
      alert("Failed to save workout. Please try again.");
      return;
    }
    
    const data = await response.json();
    console.log("Workout finished successfully:", data);
    router.push(`/history/${workout.id}`);
  } catch (error) {
    console.error("Failed to finish workout:", error);
    alert("An error occurred while saving your workout. Please try again.");
  } finally {
    setIsFinishing(false);
  }
};

  const cancelWorkout = async () => {
    if (!workout) return
    if (!confirm("Are you sure you want to cancel this workout? All progress will be lost.")) return
    try {
      await fetch(`/api/workouts/${workout.id}`, { method: "DELETE" })
      router.push("/dashboard")
    } catch (error) {
      console.error("Failed to cancel workout:", error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!workout) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Failed to start workout</p>
        <Button onClick={() => router.push("/dashboard")} className="mt-4">
          Go to Dashboard
        </Button>
      </div>
    )
  }

  const completedSets = exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.completed).length, 0)
  const totalSets = exercises.reduce((acc, ex) => acc + ex.sets.length, 0)

  return (
    <div className="flex gap-6 h-[calc(100vh-4rem)]">
      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold">{workout.day_name || workout.program_name || "Workout"}</h1>
            <div className="flex items-center gap-4 text-muted-foreground mt-1">
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {formatTime(elapsedTime)}
              </span>
              <span>
                {completedSets} / {totalSets} sets
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={cancelWorkout}>
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button onClick={() => setIsFinishDialogOpen(true)}>
              <Check className="mr-2 h-4 w-4" />
              Finish
            </Button>
          </div>
        </div>

        {/* Exercise List */}
        <div className="flex-1 overflow-auto space-y-4">
          {exercises.length === 0 ? (
            <Card className="flex flex-col items-center justify-center py-12 text-center">
              <Dumbbell className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium">No exercises yet</h3>
              <p className="text-muted-foreground mb-4">Add exercises to start your workout</p>
              <Button onClick={() => setIsExerciseSheetOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Exercise
              </Button>
            </Card>
          ) : (
            exercises.map((exercise) => (
              <Collapsible
                key={exercise.exercise_id}
                open={expandedExercises.has(exercise.exercise_id)}
                onOpenChange={() => toggleExerciseExpanded(exercise.exercise_id)}
              >
                <Card>
                  <CollapsibleTrigger asChild>
                    <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {expandedExercises.has(exercise.exercise_id) ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                          <div>
                            <CardTitle className="text-lg">{exercise.exercise_name}</CardTitle>
                            <Badge className={`mt-1 ${muscleGroupColors[exercise.muscle_group] || ""}`}>
                              {exercise.muscle_group}
                            </Badge>
                          </div>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {exercise.sets.filter((s) => s.completed).length} / {exercise.sets.length} sets
                        </div>
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0 overflow-x-auto">
                      {/* Last Session Info */}
                      {exercise.lastSession && (
                        <div className="mb-4 p-3 rounded-lg bg-muted/50 text-sm">
                          <div className="flex items-center gap-2 text-muted-foreground mb-2">
                            <History className="h-4 w-4" />
                            <span>Last session: {new Date(exercise.lastSession.date).toLocaleDateString()}</span>
                          </div>
                          <div className="flex gap-4 text-xs">
                            {exercise.lastSession.sets.slice(0, 5).map((set, i) => (
                              <span key={i}>
                                {set.weight}kg × {set.reps}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Sets Table */}
                      <div className="space-y-2">
                        <div className="grid grid-cols-[40px_1fr_1fr_80px_60px_80px] gap-2 text-sm font-medium text-muted-foreground px-2">
                          <span>Set</span>
                          <span>Weight (kg)</span>
                          <span>Reps</span>
                          <span>RPE</span>
                          <span className="text-center">Done</span>
                          <span className="text-center">Actions</span>
                        </div>
                        {exercise.sets.map((set) => (
                          <div
                            key={set.id}
                            className={`grid grid-cols-[40px_1fr_1fr_80px_60px_80px] gap-2 items-center p-2 rounded-lg ${
                              set.completed ? "bg-green-50 dark:bg-green-950/30" : "bg-muted/30"
                            }`}
                          >
                            <span className="font-medium text-center">{set.set_number}</span>
                            <Input
                              type="number"
                              placeholder="0"
                              value={set.weight ?? ""}
                              onChange={(e) => {
                                const value = e.target.value
                                const numValue = value ? parseFloat(value) : null
                                console.log("Weight changed:", { value, numValue })
                                updateSet(set.id, { weight: numValue })
                              }}
                              className="h-9 min-w-0"
                            />
                            <Input
                              type="number"
                              placeholder="0"
                              value={set.reps ?? ""}
                              onChange={(e) => {
                                const value = e.target.value
                                const numValue = value ? parseInt(value, 10) : null
                                console.log("Reps changed:", { value, numValue })
                                updateSet(set.id, { reps: numValue })
                              }}
                              className="h-9 min-w-0"
                            />
                            <Input
                              type="number"
                              placeholder="RPE"
                              min="1"
                              max="10"
                              value={set.rpe ?? ""}
                              onChange={(e) => {
                                const value = e.target.value
                                const numValue = value ? parseFloat(value) : null
                                console.log("RPE changed:", { value, numValue })
                                updateSet(set.id, { rpe: numValue })
                              }}
                              className="h-9 w-full"
                            />
                            <div className="flex justify-center">
                              <Checkbox
                                checked={set.completed === 1}
                                onCheckedChange={(checked) => updateSet(set.id, { completed: checked ? 1 : 0 })}
                              />
                            </div>
                            <div className="flex gap-1 justify-center">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 flex-shrink-0"
                                onClick={() => duplicateSet(exercise.exercise_id, set)}
                                title="Duplicate set"
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive flex-shrink-0"
                                onClick={() => deleteSet(set.id, exercise.exercise_id)}
                                title="Delete set"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <Button
                        variant="outline"
                        className="w-full mt-3 bg-transparent"
                        onClick={() => addSet(exercise.exercise_id)}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Add Set
                      </Button>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            ))
          )}

          {exercises.length > 0 && (
            <Button variant="outline" className="w-full bg-transparent" onClick={() => setIsExerciseSheetOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Exercise
            </Button>
          )}
        </div>
      </div>

      {/* Exercise Sidebar Navigation */}
      {exercises.length > 0 && (
        <Card className="w-64 flex-shrink-0 hidden xl:flex flex-col">
          <CardHeader>
            <CardTitle className="text-sm">Exercises</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto">
            <div className="space-y-2">
              {exercises.map((ex) => {
                const completed = ex.sets.filter((s) => s.completed).length
                const total = ex.sets.length
                const allDone = completed === total && total > 0

                return (
                  <button
                    type="button"
                    key={ex.exercise_id}
                    className={`w-full text-left p-2 rounded-lg text-sm transition-colors ${
                      allDone ? "bg-green-100 dark:bg-green-950" : "hover:bg-muted"
                    }`}
                    onClick={() => {
                      setExpandedExercises((prev) => new Set([...prev, ex.exercise_id]))
                      document.getElementById(`exercise-${ex.exercise_id}`)?.scrollIntoView({ behavior: "smooth" })
                    }}
                  >
                    <p className="font-medium truncate">{ex.exercise_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {completed}/{total} sets
                    </p>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Exercise Sheet */}
      <Sheet open={isExerciseSheetOpen} onOpenChange={setIsExerciseSheetOpen}>
        <SheetContent className="sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Add Exercise</SheetTitle>
            <SheetDescription>Select an exercise to add to your workout.</SheetDescription>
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
              {availableExercises.map((exercise) => (
                <button
                  type="button"
                  key={exercise.id}
                  className="w-full p-3 rounded-lg border text-left hover:bg-accent transition-colors"
                  onClick={() => addExercise(exercise)}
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

      {/* Finish Workout Dialog */}
      <Dialog open={isFinishDialogOpen} onOpenChange={setIsFinishDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finish Workout</DialogTitle>
            <DialogDescription>Great job! Give your workout a name and save your progress.</DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="p-4 rounded-lg bg-muted">
                <p className="text-2xl font-bold">{formatTime(elapsedTime)}</p>
                <p className="text-sm text-muted-foreground">Duration</p>
              </div>
              <div className="p-4 rounded-lg bg-muted">
                <p className="text-2xl font-bold">{completedSets}</p>
                <p className="text-sm text-muted-foreground">Sets Completed</p>
              </div>
            </div>
            <Input
              placeholder="Workout name (optional)"
              value={workoutName}
              onChange={(e) => setWorkoutName(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsFinishDialogOpen(false)}>
              Continue Workout
            </Button>
            <Button onClick={finishWorkout}>Save Workout</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function WorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <WorkoutContent />
    </Suspense>
  )
}
