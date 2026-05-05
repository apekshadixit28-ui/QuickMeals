import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const mealType = searchParams.get('meal_type')
    const platform = searchParams.get('platform')

    let query = supabase
      .from('saved_reels')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (mealType) query = query.eq('meal_type', mealType)
    if (platform) query = query.eq('platform', platform)

    const { data, error } = await query
    if (error) throw error

    return NextResponse.json({ reels: data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()

    // Use clean dish name as title if available, keep original as fallback
    const savedTitle = body.extracted?.dishName ?? body.title

    const { data, error } = await supabase
      .from('saved_reels')
      .insert({
        user_id:       user.id,
        platform:      body.platform ?? 'youtube',
        video_id:      body.videoId,
        url:           body.url,
        thumbnail_url: body.thumbnail,
        title:         savedTitle,
        channel_name:  body.channelName,
        meal_type:     body.mealType ?? null,
        cuisine:       body.cuisine  ?? null,
        ingredients:   body.extracted?.ingredients ?? [],
        prep_time:     body.extracted?.prepTime    ?? null,
        calories:      body.extracted?.calories    ?? null,
        servings:      body.extracted?.servings    ?? null,
      })
      .select()
      .single()

    if (error) {
      // Duplicate — already saved
      if (error.code === '23505') {
        return NextResponse.json({ error: 'Already saved' }, { status: 409 })
      }
      throw error
    }

    return NextResponse.json({ reel: data }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
