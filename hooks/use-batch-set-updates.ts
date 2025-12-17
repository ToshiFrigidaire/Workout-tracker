import { useCallback, useRef } from "react"

interface BatchSetUpdate {
  setId: number
  updates: Record<string, any>
}

export function useBatchSetUpdates(batchDelay = 500, maxBatchSize = 10) {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const pendingUpdatesRef = useRef<Map<number, Record<string, any>>>(new Map())

  const batchUpdate = useCallback(
    (setId: number, updates: Record<string, any>) => {
      // Merge with existing pending updates for this set
      const existing = pendingUpdatesRef.current.get(setId) || {}
      const merged = { ...existing, ...updates }
      pendingUpdatesRef.current.set(setId, merged)

      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }

      // Set new timeout or trigger immediately if batch is full
      const shouldTriggerImmediately = pendingUpdatesRef.current.size >= maxBatchSize

      if (shouldTriggerImmediately) {
        flushBatch()
      } else {
        timeoutRef.current = setTimeout(flushBatch, batchDelay)
      }
    },
    [batchDelay, maxBatchSize]
  )

  const flushBatch = useCallback(async () => {
    if (pendingUpdatesRef.current.size === 0) return

    const updates: BatchSetUpdate[] = Array.from(pendingUpdatesRef.current.entries()).map(
      ([setId, updates]) => ({ setId, updates })
    )

    // Clear pending updates
    pendingUpdatesRef.current.clear()
    
    // Clear timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }

    try {
      console.log("Batch updating sets:", updates)
      
      const response = await fetch("/api/workouts/sets/batch", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      })

      if (!response.ok) {
        const error = await response.json()
        console.error("Batch update error:", error)
        return
      }

      const data = await response.json()
      console.log("Batch update successful:", data)
    } catch (error) {
      console.error("Failed to batch update sets:", error)
    }
  }, [])

  const cancelBatch = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    pendingUpdatesRef.current.clear()
  }, [])

  return {
    batchUpdate,
    flushBatch,
    cancelBatch,
    hasPendingUpdates: () => pendingUpdatesRef.current.size > 0
  }
}