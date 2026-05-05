import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { extractMealInfo } from '@/lib/extract'
import { getVideoById } from '@/lib/youtube'

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g,  '&')
    .replace(/&lt;/g,   '<')
    .replace(/&gt;/g,   '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g,  "'")
    .replace(/&apos;/g, "'")
    .replace(/\\n/g, '\n')
}

async function fetchInstagramCaption(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      },
    })
    if (!res.ok) return ''
    const html = await res.text()
    const descMatch = html.match(/<meta property="og:description"\s+content="([^"]+)"/)
                  ?? html.match(/<meta content="([^"]+)"\s+property="og:description"/)
    return decodeHtmlEntities(descMatch?.[1] ?? '')
  } catch {
    return ''
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Allow re-extracting a single reel or all
    const body = await req.json().catch(() => ({}))
    const singleId: string | null = body.reelId ?? null

    let query = supabase
      .from('saved_reels')
      .select('id, platform, video_id, url, title')
      .eq('user_id', user.id)

    if (singleId) query = query.eq('id', singleId)

    const { data: reels, error } = await query
    if (error) throw error
    if (!reels?.length) return NextResponse.json({ updated: 0 })

    let updated = 0
    let failed  = 0

    for (const reel of reels) {
      try {
        let title       = reel.title ?? ''
        let description = ''

        if (reel.platform === 'youtube') {
          // Re-fetch video details for fresh description
          const video = await getVideoById(reel.video_id)
          if (video) {
            title       = video.title
            description = video.description
          }
        } else {
          // Re-scrape Instagram caption
          description = await fetchInstagramCaption(reel.url)
        }

        const extracted = await extractMealInfo(
          title,
          description,
          reel.platform === 'youtube' ? reel.video_id : undefined,
          reel.platform === 'youtube' ? 'youtube' : 'instagram'
        )

        // Only update if we found something useful
        if (extracted.dishName || extracted.ingredients.length > 0 || extracted.prepTime || extracted.calories) {
          const updatePayload: Record<string, any> = {
            ingredients: extracted.ingredients,
            prep_time:   extracted.prepTime,
            calories:    extracted.calories,
            servings:    extracted.servings,
          }
          // Update title with clean dish name if found
          if (extracted.dishName) updatePayload.title = extracted.dishName

          await supabase
            .from('saved_reels')
            .update(updatePayload)
            .eq('id', reel.id)
            .eq('user_id', user.id)
          updated++
        }

        // Small delay to respect Groq rate limits
        await new Promise(r => setTimeout(r, 400))
      } catch {
        failed++
      }
    }

    return NextResponse.json({
      total:   reels.length,
      updated,
      failed,
      message: `Updated ${updated} of ${reels.length} reels`,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
