import { NextRequest, NextResponse } from 'next/server'
import { buildSearchQuery } from '@/lib/queryBuilder'
import { searchFoodReels } from '@/lib/youtube'
import { extractMealInfo } from '@/lib/extract'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { QuizAnswers } from '@/types'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const answers: QuizAnswers = body.answers

    const required: (keyof QuizAnswers)[] = ['source', 'mealType', 'hunger', 'time', 'mood', 'cuisine', 'dietary']
    for (const field of required) {
      if (!answers?.[field]) {
        return NextResponse.json({ error: `Missing required field: ${field}` }, { status: 400 })
      }
    }

    const source = answers.source ?? 'youtube'

    // ── Instagram only: return matching reels from user's saved library ──
    if (source === 'instagram') {
      const supabase = await createServerSupabaseClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        return NextResponse.json({
          query: 'Your saved Instagram reels',
          reels: [],
          instagramNote: 'Sign in and save Instagram reels to your library first.',
        })
      }

      const baseQuery = supabase
        .from('saved_reels')
        .select('*')
        .eq('user_id', user.id)
        .eq('platform', 'instagram')

      // Step 1: exact meal_type match
      let { data } = await baseQuery.eq('meal_type', answers.mealType)

      // Step 2: reels with no meal_type set (null) — better than wrong type
      if (!data || data.length === 0) {
        const nullFallback = await baseQuery.is('meal_type', null)
        data = nullFallback.data ?? []
      }

      // Step 3: last resort — show all but exclude obvious mismatches
      if (!data || data.length === 0) {
        const exclude = answers.mealType === 'lunch' || answers.mealType === 'dinner'
          ? ['breakfast', 'snack']
          : answers.mealType === 'breakfast'
          ? ['dinner', 'lunch']
          : []
        const allResult = await baseQuery
        data = (allResult.data ?? []).filter((r: any) => !exclude.includes(r.meal_type))
      }

      const normalise = (r: any) => ({
        videoId:     r.video_id,
        platform:    'instagram' as const,
        description: '',
        title:       r.title,
        thumbnail:   r.thumbnail_url ?? '',
        channelName: r.channel_name  ?? '',
        url:         r.url,
        duration:    '',
        shortsUrl:   r.url,
        extracted: {
          dishName:    null,
          ingredients: r.ingredients ?? [],
          prepTime:    r.prep_time   ?? null,
          calories:    r.calories    ?? null,
          servings:    r.servings    ?? null,
          method:      'regex' as const,
        },
      })

      const reels      = data.map(normalise)
      const queryLabel = `Your saved Instagram ${answers.mealType} reels (${reels.length} found)`
      const note       = reels.length === 0
        ? 'No Instagram reels saved yet — import your saved_posts.json or paste Instagram URLs in My Library.'
        : null

      return NextResponse.json({ query: queryLabel, reels, instagramNote: note })
    }

    // ── YouTube or Both: search YouTube ──
    const query = buildSearchQuery(answers)
    const youtubeReels = await searchFoodReels(query)

    const youtubeWithInfo = await Promise.all(
      youtubeReels.map(async (reel, i) => {
        await new Promise(r => setTimeout(r, i * 300))
        const extracted = await extractMealInfo(reel.title, reel.description, reel.videoId, 'youtube')
        return { ...reel, platform: 'youtube' as const, extracted }
      })
    )

    // ── Both: also fetch matching Instagram saved reels ──
    let instagramReels: any[] = []
    if (source === 'both') {
      const supabase = await createServerSupabaseClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        let igQuery = supabase
          .from('saved_reels')
          .select('*')
          .eq('user_id', user.id)
          .eq('platform', 'instagram')
        if (answers.mealType) igQuery = igQuery.eq('meal_type', answers.mealType)
        const { data } = await igQuery
        instagramReels = (data ?? []).map((r: any) => ({
          videoId:     r.video_id,
          platform:    'instagram' as const,
          description: '',
          title:       r.title,
          thumbnail:   r.thumbnail_url ?? '',
          channelName: r.channel_name  ?? '',
          url:         r.url,
          duration:    '',
          shortsUrl:   r.url,
          extracted: {
            ingredients: r.ingredients ?? [],
            prepTime:    r.prep_time   ?? null,
            calories:    r.calories    ?? null,
            servings:    r.servings    ?? null,
            method:      'regex' as const,
          dishName:    null,
          mealType:    null,
          },
        }))
      }
    }

    // Instagram reels first when source=both
    const reels = source === 'both'
      ? [...instagramReels, ...youtubeWithInfo]
      : youtubeWithInfo

    return NextResponse.json({ query, reels })
  } catch (error: any) {
    console.error('Search error:', error)
    if (error.message?.includes('quota')) {
      return NextResponse.json({ error: 'YouTube API quota exceeded. Try again tomorrow.' }, { status: 429 })
    }
    return NextResponse.json({ error: error.message ?? 'Search failed' }, { status: 500 })
  }
}
