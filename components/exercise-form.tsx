"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import type { Exercise } from "@/lib/types"

interface ExerciseFormProps {
  exercise?: Exercise | null
  muscleGroups: string[]
  onSuccess: () => void
  onCancel: () => void
}

export function ExerciseForm({ exercise, muscleGroups, onSuccess, onCancel }: ExerciseFormProps) {
  const [name, setName] = useState(exercise?.name || "")
  const [muscleGroup, setMuscleGroup] = useState(exercise?.muscle_group || "")
  const [instructions, setInstructions] = useState(exercise?.instructions || "")
  const [mediaUrl, setMediaUrl] = useState(exercise?.media_url || "")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const url = exercise ? `/api/exercises/${exercise.id}` : "/api/exercises"
      const method = exercise ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          muscle_group: muscleGroup,
          instructions: instructions || null,
          media_url: mediaUrl || null,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to save exercise")
      }

      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 mt-6">
      {error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <div className="space-y-2">
        <Label htmlFor="name">Exercise Name</Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Bench Press"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="muscleGroup">Muscle Group</Label>
        <Select value={muscleGroup} onValueChange={setMuscleGroup} required>
          <SelectTrigger>
            <SelectValue placeholder="Select muscle group" />
          </SelectTrigger>
          <SelectContent>
            {muscleGroups.map((group) => (
              <SelectItem key={group} value={group}>
                {group}
              </SelectItem>
            ))}
            <SelectItem value="Other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="instructions">Instructions</Label>
        <Textarea
          id="instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Describe how to perform this exercise..."
          rows={4}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="mediaUrl">Media URL (optional)</Label>
        <Input
          id="mediaUrl"
          type="url"
          value={mediaUrl}
          onChange={(e) => setMediaUrl(e.target.value)}
          placeholder="https://example.com/image.jpg"
        />
      </div>

      <div className="flex gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1 bg-transparent">
          Cancel
        </Button>
        <Button type="submit" disabled={loading} className="flex-1">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {exercise ? "Update" : "Create"}
        </Button>
      </div>
    </form>
  )
}
