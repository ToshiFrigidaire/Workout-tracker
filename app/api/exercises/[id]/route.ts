import { type NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { getDb } from "@/lib/db"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const db = getDb()

    const exercise = db
      .prepare("SELECT * FROM exercises WHERE id = ? AND (user_id IS NULL OR user_id = ?)")
      .get(id, user.id)

    if (!exercise) {
      return NextResponse.json({ error: "Exercise not found" }, { status: 404 })
    }

    return NextResponse.json({ exercise })
  } catch (error) {
    console.error("Exercise fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch exercise" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { name, muscle_group, instructions, media_url } = await req.json()

    const db = getDb()

    // Check if exercise exists and belongs to user (only custom exercises can be edited)
    const existing = db.prepare("SELECT * FROM exercises WHERE id = ? AND user_id = ?").get(id, user.id)

    if (!existing) {
      return NextResponse.json({ error: "Exercise not found or cannot be edited" }, { status: 404 })
    }

    db.prepare("UPDATE exercises SET name = ?, muscle_group = ?, instructions = ?, media_url = ? WHERE id = ?").run(
      name,
      muscle_group,
      instructions || null,
      media_url || null,
      id,
    )

    const exercise = db.prepare("SELECT * FROM exercises WHERE id = ?").get(id)

    return NextResponse.json({ exercise })
  } catch (error) {
    console.error("Exercise update error:", error)
    return NextResponse.json({ error: "Failed to update exercise" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const db = getDb()

    // Only custom exercises can be deleted
    const existing = db.prepare("SELECT * FROM exercises WHERE id = ? AND user_id = ?").get(id, user.id)

    if (!existing) {
      return NextResponse.json({ error: "Exercise not found or cannot be deleted" }, { status: 404 })
    }

    db.prepare("DELETE FROM exercises WHERE id = ?").run(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Exercise delete error:", error)
    return NextResponse.json({ error: "Failed to delete exercise" }, { status: 500 })
  }
}
