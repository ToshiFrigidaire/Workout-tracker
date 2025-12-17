import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function GET() {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = getDb()
    const groups = db.prepare("SELECT DISTINCT muscle_group FROM exercises ORDER BY muscle_group").all() as {
      muscle_group: string
    }[]

    return NextResponse.json({ muscleGroups: groups.map((g) => g.muscle_group) })
  } catch (error) {
    console.error("Muscle groups fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch muscle groups" }, { status: 500 })
  }
}
