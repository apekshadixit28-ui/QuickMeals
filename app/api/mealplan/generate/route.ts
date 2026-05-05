import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { searchFoodReels } from '@/lib/youtube'
import { generateWeeklyPlan, PlanReel, shuffle } from '@/lib/mealplan'

const NEEDED_PER_TYPE = 7

const YT_QUERIES: Record<string, string> = {
  breakfast: 'easy healthy breakfast recipe',
  lunch:     'quick lunch recipe easy',
  dinner:    'simple dinner recipe homemade',
  snack:     'healthy snack recipe quick',
}

async function fetchYouTubeFiller(mealType: string, count: number): Promise<PlanReel[]> {
  try {
    const query   = YT_QUERIES[mealType] ?? `${mealType} recipe`
    const results = await searchFoodReels(query, Math.min(count, 12))
    return results.map(v => ({
      id:          v.videoId,
      videoId:     v.videoId,
      platform:    'youtube',
      title:       v.title,
      thumbnail:   v.thumbnail,
      url:         v.url,
      shortsUrl:   v.shortsUrl,
      mealType,
      ingredients: [],
      prepTime:    null,
      calories:    null,
      source:      'youtube' as const,
    }))
  } catch {
    return []
  }
}

function dbRowToPlanReel(r: any): PlanReel {
  return {
    id:          r.id,
    videoId:     r.video_id,
    platform:    r.platform,
    title:       r.title,
    thumbnail:   r.thumbnail_url ?? '',
    url:         r.url,
    shortsUrl:   r.platform === 'youtube'
      ? `https://www.youtube.com/shorts/${r.video_id}`
      : r.url,
    mealType:    r.meal_type,
    ingredients: r.ingredients ?? [],
    prepTime:    r.prep_time   ?? null,
    calories:    r.calories    ?? null,
    source:      'saved' as const,
  }
}

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Fetch all saved reels
    const { data: savedData, error } = await supabase
      .from('saved_reels')
      .select('*')
      .eq('user_id', user.id)

    if (error) throw error

    // Group saved reels by meal type
    const saved = (savedData ?? []).map(dbRowToPlanReel)
    const savedByType: Record<string, PlanReel[]> = {
      breakfast: shuffle(saved.filter(r => r.mealType === 'breakfast')),
      lunch:     shuffle(saved.filter(r => r.mealType === 'lunch')),
      dinner:    shuffle(saved.filter(r => r.mealType === 'dinner')),
    }

    // Fill each type up to NEEDED_PER_TYPE with YouTube results
    const pools: Record<string, PlanReel[]> = {}

    await Promise.all(
      (['breakfast', 'lunch', 'dinner'] as const).map(async type => {
        const existing  = savedByType[type]
        const shortage  = NEEDED_PER_TYPE - existing.length

        let ytFiller: PlanReel[] = []
        if (shortage > 0) {
          ytFiller = await fetchYouTubeFiller(type, shortage + 3) // fetch a few extra for variety
        }

        // Deduplicate YouTube results (avoid same video as saved)
        const savedIds = new Set(existing.map(r => r.videoId))
        const freshYt  = ytFiller.filter(r => !savedIds.has(r.videoId))

        // Saved reels first, then YouTube filler, shuffled together after
        pools[type] = shuffle([...existing, ...freshYt]).slice(0, NEEDED_PER_TYPE + 3)
      })
    )

    const plan = generateWeeklyPlan(
      pools.breakfast,
      pools.lunch,
      pools.dinner,
    )

    // Save to DB
    await supabase
      .from('meal_plans')
      .upsert(
        { user_id: user.id, week_start: plan.weekStart, plan_data: plan.days },
        { onConflict: 'user_id,week_start' }
      )

    return NextResponse.json({ plan })
  } catch (error: any) {
    console.error('Meal plan error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
