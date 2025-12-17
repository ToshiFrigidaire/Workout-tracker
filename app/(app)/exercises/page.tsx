"use client"

import { useEffect, useState, useCallback } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Search, Plus, Dumbbell, Edit, Trash2, X } from "lucide-react"
import type { Exercise } from "@/lib/types"
import { ExerciseForm } from "@/components/exercise-form"

const muscleGroupColors: Record<string, string> = {
  Chest: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  Back: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  Shoulders: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Arms: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Legs: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  Core: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
}

export default function ExercisesPage() {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [muscleGroups, setMuscleGroups] = useState<string[]>([])
  const [search, setSearch] = useState("")
  const [selectedGroup, setSelectedGroup] = useState<string>("all")
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchExercises = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (selectedGroup && selectedGroup !== "all") params.set("muscleGroup", selectedGroup)

      const res = await fetch(`/api/exercises?${params}`)
      const data = await res.json()
      setExercises(data.exercises || [])
    } catch (error) {
      console.error("Failed to fetch exercises:", error)
    } finally {
      setLoading(false)
    }
  }, [search, selectedGroup])

  useEffect(() => {
    fetch("/api/exercises/muscle-groups")
      .then((res) => res.json())
      .then((data) => setMuscleGroups(data.muscleGroups || []))
  }, [])

  useEffect(() => {
    const debounce = setTimeout(fetchExercises, 300)
    return () => clearTimeout(debounce)
  }, [fetchExercises])

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this exercise?")) return
    try {
      await fetch(`/api/exercises/${id}`, { method: "DELETE" })
      fetchExercises()
      if (selectedExercise?.id === id) setSelectedExercise(null)
    } catch (error) {
      console.error("Failed to delete exercise:", error)
    }
  }

  const handleFormSuccess = () => {
    setIsFormOpen(false)
    setEditingExercise(null)
    fetchExercises()
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-6">
      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold">Exercise Library</h1>
            <p className="text-muted-foreground">Browse and manage your exercises</p>
          </div>
          <Button onClick={() => setIsFormOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Exercise
          </Button>
        </div>

        {/* Filters */}
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search exercises..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={selectedGroup} onValueChange={setSelectedGroup}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All muscle groups" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All muscle groups</SelectItem>
              {muscleGroups.map((group) => (
                <SelectItem key={group} value={group}>
                  {group}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Exercise Grid */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardHeader>
                    <div className="h-5 w-32 bg-muted rounded" />
                    <div className="h-4 w-20 bg-muted rounded" />
                  </CardHeader>
                </Card>
              ))}
            </div>
          ) : exercises.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Dumbbell className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium">No exercises found</h3>
              <p className="text-muted-foreground">Try adjusting your search or filters</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {exercises.map((exercise) => (
                <Card
                  key={exercise.id}
                  className={`cursor-pointer transition-all hover:shadow-md ${
                    selectedExercise?.id === exercise.id ? "ring-2 ring-primary" : ""
                  }`}
                  onClick={() => setSelectedExercise(exercise)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg">{exercise.name}</CardTitle>
                      {exercise.is_custom === 1 && (
                        <Badge variant="outline" className="text-xs">
                          Custom
                        </Badge>
                      )}
                    </div>
                    <CardDescription>
                      <Badge className={muscleGroupColors[exercise.muscle_group] || "bg-muted text-muted-foreground"}>
                        {exercise.muscle_group}
                      </Badge>
                    </CardDescription>
                  </CardHeader>
                  {exercise.instructions && (
                    <CardContent>
                      <p className="text-sm text-muted-foreground line-clamp-2">{exercise.instructions}</p>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detail Sidebar */}
      {selectedExercise && (
        <Card className="w-96 flex-shrink-0 flex flex-col">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-start justify-between">
              <div>
                <CardTitle>{selectedExercise.name}</CardTitle>
                <CardDescription>
                  <Badge
                    className={`mt-2 ${muscleGroupColors[selectedExercise.muscle_group] || "bg-muted text-muted-foreground"}`}
                  >
                    {selectedExercise.muscle_group}
                  </Badge>
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedExercise(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto">
            <div className="space-y-4">
              <div>
                <h4 className="font-medium mb-2">Instructions</h4>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {selectedExercise.instructions || "No instructions provided."}
                </p>
              </div>
              {selectedExercise.media_url && (
                <div>
                  <h4 className="font-medium mb-2">Media</h4>
                  <img
                    src={selectedExercise.media_url || "/placeholder.svg"}
                    alt={selectedExercise.name}
                    className="rounded-lg w-full"
                    crossOrigin="anonymous"
                  />
                </div>
              )}
            </div>
          </CardContent>
          {selectedExercise.is_custom === 1 && (
            <div className="p-4 border-t flex gap-2">
              <Button
                variant="outline"
                className="flex-1 bg-transparent"
                onClick={() => {
                  setEditingExercise(selectedExercise)
                  setIsFormOpen(true)
                }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </Button>
              <Button variant="destructive" className="flex-1" onClick={() => handleDelete(selectedExercise.id)}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* Add/Edit Exercise Sheet */}
      <Sheet open={isFormOpen} onOpenChange={setIsFormOpen}>
        <SheetContent className="sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{editingExercise ? "Edit Exercise" : "Add New Exercise"}</SheetTitle>
            <SheetDescription>
              {editingExercise ? "Update your custom exercise details." : "Create a new custom exercise."}
            </SheetDescription>
          </SheetHeader>
          <ExerciseForm
            exercise={editingExercise}
            muscleGroups={muscleGroups}
            onSuccess={handleFormSuccess}
            onCancel={() => {
              setIsFormOpen(false)
              setEditingExercise(null)
            }}
          />
        </SheetContent>
      </Sheet>
    </div>
  )
}
