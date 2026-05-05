'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import WeeklyGrid from '@/components/mealplan/WeeklyGrid'
import ReelDetailPanel from '@/components/reels/ReelDetailPanel'
import { WeeklyPlan, DayName, PlanReel, getWeekRange } from '@/lib/mealplan'
import { YouTubeReel } from '@/lib/youtube'
import { ExtractedMealInfo } from '@/lib/extract'

function planReelToViewReel(r: PlanReel): YouTubeReel & { extracted?: ExtractedMealInfo } {
  return {
    videoId:     r.videoId,
    platform:    r.platform as 'youtube' | 'instagram',
    title:       r.title,
    description: '',
    thumbnail:   r.thumbnail,
    channelName: '',
    duration:    '',
    url:         r.url,
    shortsUrl:   r.shortsUrl,
    extracted: {
      dishName:    null,
      mealType:    null,
      ingredients: r.ingredients,
      prepTime:    r.prepTime,
      calories:    r.calories,
      servings:    null,
      method:      'regex',
    },
  }
}

export default function MealPlanPage() {
  const [plan, setPlan]         = useState<WeeklyPlan | null>(null)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [expanded, setExpanded] = useState<(YouTubeReel & { extracted?: ExtractedMealInfo }) | null>(null)

  async function generatePlan() {
    setLoading(true)
    setError(null)
    try {
      const res  = await fetch('/api/mealplan/generate', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setPlan(data.plan)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  function handleSwap(day: DayName, mealType: 'breakfast' | 'lunch' | 'dinner') {
    if (!plan) return
    setPlan(prev => {
      if (!prev) return prev
      const dayPlan = { ...prev.days[day] }
      const current = dayPlan[mealType]
      if (!current) return prev

      // Pick a random different reel of the same meal type from the plan
      const allOfType = Object.values(prev.days)
        .map(d => d[mealType])
        .filter((r): r is PlanReel => !!r && r.videoId !== current.videoId)

      if (allOfType.length === 0) return prev
      const replacement = allOfType[Math.floor(Math.random() * allOfType.length)]
      return {
        ...prev,
        days: {
          ...prev.days,
          [day]: { ...dayPlan, [mealType]: replacement },
        },
      }
    })
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Weekly Meal Plan</h1>
          {plan && (
            <p className="text-sm text-gray-400 mt-0.5">
              {getWeekRange(plan.weekStart)}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {plan && (
            <Button variant="outline" onClick={generatePlan} disabled={loading}>
              🔀 Regenerate
            </Button>
          )}
          <Button
            className="bg-orange-500 hover:bg-orange-600"
            onClick={generatePlan}
            disabled={loading}
          >
            {loading ? 'Generating…' : plan ? '✓ Regenerate Plan' : '✨ Generate This Week\'s Plan'}
          </Button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 text-sm">
          {error}
          {error.includes('Save at least') && (
            <div className="mt-2">
              <Link href="/quiz" className="underline font-medium">
                Find meals to save →
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {!plan && !loading && !error && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="text-6xl mb-4">📅</div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">No plan yet</h2>
          <p className="text-gray-400 text-sm mb-2 max-w-sm">
            Generate a weekly meal plan using your saved recipes.
            Make sure you have saved meals with breakfast, lunch, and dinner types.
          </p>
          <p className="text-gray-400 text-xs mb-6">
            Tip: hover over any meal slot and click 🔀 to swap it for a different one.
          </p>
          <Button
            className="bg-orange-500 hover:bg-orange-600"
            onClick={generatePlan}
            disabled={loading}
          >
            {loading ? 'Generating…' : '✨ Generate This Week\'s Plan'}
          </Button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-24">
          <p className="text-gray-400 animate-pulse text-sm">Building your meal plan…</p>
        </div>
      )}

      {/* Plan grid */}
      {plan && !loading && (
        <>
          <WeeklyGrid
            plan={plan}
            onSwap={handleSwap}
            onClick={r => setExpanded(planReelToViewReel(r))}
          />
          <p className="text-xs text-gray-400 mt-4 text-center">
            Hover a meal card and click 🔀 to swap it · Click a card to see full details
          </p>
        </>
      )}

      <ReelDetailPanel
        reel={expanded}
        saved={false}
        onSave={() => {}}
        onClose={() => setExpanded(null)}
      />
    </div>
  )
}
