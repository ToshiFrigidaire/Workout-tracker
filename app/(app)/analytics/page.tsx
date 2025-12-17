"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, TrendingUp, Dumbbell, Calendar, Award } from "lucide-react"
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts"

interface AnalyticsData {
  dailyWorkouts: { date: string; count: number }[]
  muscleGroupDist: { muscle_group: string; sets_count: number }[]
  prs: { exercise_id: number; exercise_name: string; max_weight: number; max_reps: number }[]
  calendarData: { date: string; count: number }[]
  volumeData: { date: string; total_volume: number }[]
  exerciseProgress: Record<string, { date: string; weight: number }[]>
  summary: {
    totalWorkouts: number
    totalSets: number
    totalVolume: number
  }
}

const COLORS = ["#ef4444", "#3b82f6", "#8b5cf6", "#22c55e", "#f97316", "#eab308"]

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/analytics")
      .then((res) => res.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Failed to load analytics</p>
      </div>
    )
  }

  const formatWeek = (week: string) => {
    const [year, weekNum] = week.split("-")
    return `W${weekNum}`
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Analytics</h1>
        <p className="text-muted-foreground">Track your progress and performance</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Workouts</CardTitle>
            <Dumbbell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary.totalWorkouts}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Volume</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Intl.NumberFormat('en-US', {
                maximumFractionDigits: 0
              }).format(data.summary.totalVolume)} kg
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Sets</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary.totalSets.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Workout Frequency */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Workout Frequency</CardTitle>
          <CardDescription>Last 30 days</CardDescription>
        </CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.dailyWorkouts}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="date" 
                tickFormatter={formatDate}
                className="text-xs"
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis className="text-xs" />
              <Tooltip 
                formatter={(value) => [value, "Workouts"]}
                labelFormatter={formatDate}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Bar 
                dataKey="count" 
                name="Workouts" 
                fill="hsl(var(--primary))" 
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Volume Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Volume Trend (kg)</CardTitle>
          <CardDescription>Last 30 days</CardDescription>
        </CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.volumeData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="date" 
                tickFormatter={formatDate}
                className="text-xs"
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis 
                className="text-xs"
                tickFormatter={(value) => {
                  if (value >= 1000) return `${value / 1000}k`
                  return value
                }}
              />
              <Tooltip 
                formatter={(value: number) => [`${value} kg`, "Volume"]}
                labelFormatter={formatDate}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Line 
                type="monotone" 
                dataKey="total_volume" 
                name="Volume" 
                stroke="hsl(var(--primary))" 
                strokeWidth={2} 
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Muscle Group Distribution</CardTitle>
            <CardDescription>Last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.muscleGroupDist}
                    dataKey="sets_count"
                    nameKey="muscle_group"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ muscle_group }) => muscle_group}
                  >
                    {data.muscleGroupDist.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workout Calendar</CardTitle>
            <CardDescription>Last 90 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: 90 }, (_, i) => {
                const date = new Date()
                date.setDate(date.getDate() - (89 - i))
                const dateStr = date.toISOString().split("T")[0]
                const dayData = data.calendarData.find((d) => d.date === dateStr)
                const count = dayData?.count || 0

                return (
                  <div
                    key={dateStr}
                    className={`w-3 h-3 rounded-sm ${
                      count === 0
                        ? "bg-muted"
                        : count === 1
                          ? "bg-green-300 dark:bg-green-800"
                          : "bg-green-500 dark:bg-green-600"
                    }`}
                    title={`${dateStr}: ${count} workout${count !== 1 ? "s" : ""}`}
                  />
                )
              })}
            </div>
            <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
              <span>Less</span>
              <div className="w-3 h-3 rounded-sm bg-muted" />
              <div className="w-3 h-3 rounded-sm bg-green-300 dark:bg-green-800" />
              <div className="w-3 h-3 rounded-sm bg-green-500 dark:bg-green-600" />
              <span>More</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Exercise Progress */}
      {Object.entries(data.exerciseProgress).length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Exercise Progress</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            {Object.entries(data.exerciseProgress).map(([name, progress]) => (
              <Card key={name}>
                <CardHeader>
                  <CardTitle>{name}</CardTitle>
                  <CardDescription>Max weight over time</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={progress}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(d) =>
                            new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                          }
                          className="text-xs"
                        />
                        <YAxis className="text-xs" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px",
                          }}
                          formatter={(value: number) => [`${value} kg`, "Weight"]}
                        />
                        <Line
                          type="monotone"
                          dataKey="weight"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2}
                          dot={{ fill: "hsl(var(--primary))" }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Personal Records */}
      {data.prs.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Personal Records</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.prs.map((pr, index) => (
              <Card key={pr.exercise_id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{pr.exercise_name}</CardTitle>
                    {index < 3 && <Badge variant={index === 0 ? "default" : "secondary"}>#{index + 1}</Badge>}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{pr.max_weight} kg</div>
                  <p className="text-sm text-muted-foreground">Personal best weight</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

