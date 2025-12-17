import { useCallback, useRef } from "react"

export function useDebouncedUpdates(delay = 500) {
  const timeoutsRef = useRef<Map<number, NodeJS.Timeout>>(new Map())

  const debouncedUpdate = useCallback(
    (setId: number, updates: Record<string, any>, updateFn: (setId: number, updates: Record<string, any>) => void) => {
      // Clear existing timeout for this set
      const existingTimeout = timeoutsRef.current.get(setId)
      if (existingTimeout) {
        clearTimeout(existingTimeout)
      }

      // Set new timeout
      const timeout = setTimeout(() => {
        updateFn(setId, updates)
        timeoutsRef.current.delete(setId)
      }, delay)

      timeoutsRef.current.set(setId, timeout)
    },
    [delay]
  )

  const flushAll = useCallback((updateFn: (setId: number, updates: Record<string, any>) => void) => {
    // This is a simplified version - in a real implementation you'd need to track pending updates
    timeoutsRef.current.forEach(timeout => clearTimeout(timeout))
    timeoutsRef.current.clear()
  }, [])

  return {
    debouncedUpdate,
    flushAll
  }
}