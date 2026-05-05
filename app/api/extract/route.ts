import { NextRequest, NextResponse } from 'next/server'
import { getVideoById } from '@/lib/youtube'
import { extractMealInfo } from '@/lib/extract'

function parseYouTubeId(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.hostname.includes('youtube.com')) {
      return u.searchParams.get('v') ?? u.pathname.split('/').pop() ?? null
    }
    if (u.hostname === 'youtu.be') {
      return u.pathname.slice(1)
    }
  } catch {}
  return null
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g,  '&')
    .replace(/&lt;/g,   '<')
    .replace(/&gt;/g,   '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g,  "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code)))
    .replace(/\\n/g, '\n')
    .replace(/\\u0026/g, '&')
}

async function parseInstagramReel(url: string) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    },
  })

  if (!res.ok) throw new Error('Could not fetch Instagram reel — it may be private or unavailable')

  const html = await res.text()

  // Try og meta tags first
  const titleMatch = html.match(/<meta property="og:title"\s+content="([^"]+)"/)
              ?? html.match(/<meta content="([^"]+)"\s+property="og:title"/)
  const descMatch  = html.match(/<meta property="og:description"\s+content="([^"]+)"/)
              ?? html.match(/<meta content="([^"]+)"\s+property="og:description"/)
  const imgMatch   = html.match(/<meta property="og:image"\s+content="([^"]+)"/)
              ?? html.match(/<meta content="([^"]+)"\s+property="og:image"/)

  // Also try to pull caption from JSON-LD or script tags
  let caption = ''
  const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (jsonLdMatch) {
    try {
      const ld = JSON.parse(jsonLdMatch[1])
      caption = ld.caption ?? ld.description ?? ld.articleBody ?? ''
    } catch {}
  }

  // Try shared_data JSON (older Instagram embed format)
  const sharedDataMatch = html.match(/window\._sharedData\s*=\s*({[\s\S]*?});<\/script>/)
  if (sharedDataMatch && !caption) {
    try {
      const data = JSON.parse(sharedDataMatch[1])
      const edges = data?.entry_data?.PostPage?.[0]?.graphql?.shortcode_media?.edge_media_to_caption?.edges
      caption = edges?.[0]?.node?.text ?? ''
    } catch {}
  }

  const rawTitle = titleMatch?.[1] ?? 'Instagram Reel'
  const rawDesc  = descMatch?.[1]  ?? caption ?? ''

  const title       = decodeHtmlEntities(rawTitle)
  const description = decodeHtmlEntities(rawDesc || caption)
  const thumbnail   = imgMatch?.[1] ?? null

  // Extract reel shortcode from URL
  const shortcodeMatch = url.match(/\/reel\/([A-Za-z0-9_-]+)/)
  const videoId = shortcodeMatch?.[1] ?? url

  // Try to infer author from title (Instagram titles are often "username on Instagram: caption")
  const channelMatch = title.match(/^(.+?)\s+on Instagram/)
  const channelName  = channelMatch?.[1] ?? ''
  const cleanTitle   = channelMatch
    ? (description.slice(0, 80) || title)
    : title

  return {
    title:       cleanTitle,
    description,
    thumbnail,
    platform:    'instagram' as const,
    url,
    videoId,
    channelName,
    duration:    '',
    shortsUrl:   url,
  }
}

// Detect restaurant/cafe content — not a cooking recipe
function isRestaurantContent(text: string): boolean {
  const lower = text.toLowerCase()
  // Strong restaurant indicators
  const restaurantPhrases = [
    'places to eat', 'food spots', 'food spot', 'must visit', 'hidden gem',
    'food guide', 'food trail', 'restaurants in', 'cafes in', 'cafe in',
    'dine at', 'dining at', 'check my comment for location',
    'save and share with your friends', 'book a table', 'reserve a table',
    'opening hours', 'ambiance', 'ambience', 'vibe of the',
  ]
  if (restaurantPhrases.some(p => lower.includes(p))) return true
  // Has 📍 location pin AND no recipe indicators
  if (text.includes('📍') && !lower.includes('recipe') && !lower.includes('ingredient')) return true
  return false
}

// Infer meal type — check dessert/snack FIRST to avoid misclassification
function inferMealType(title: string, description: string): string | null {
  const text = (title + ' ' + description).toLowerCase()

  // Desserts and sweets — must check BEFORE lunch/dinner to avoid custard → lunch
  const dessertWords = [
    'dessert', 'sweet', 'cake', 'cookie', 'brownie', 'muffin', 'custard',
    'pudding', 'halwa', 'sheera', 'kheer', 'barfi', 'ladoo', 'gulab jamun',
    'posset', 'mousse', 'tart', 'cheesecake', 'ice cream', 'gelato',
    'panna cotta', 'tiramisu', 'crepe', 'waffle', 'donut', 'churros',
  ]
  const snackWords = [
    'snack', 'bite', 'dip', 'chips', 'popcorn', 'smoothie', 'energy ball',
    'chaat', 'samosa', 'pakora', 'vada', 'bhajiya',
  ]
  const breakfastWords = [
    'breakfast', 'pancake', 'omelette', 'oatmeal', 'granola', 'toast',
    'egg muffin', 'morning', 'brunch', 'upma', 'poha', 'idli', 'dosa',
    'paratha', 'porridge',
  ]
  const lunchWords = [
    'lunch', 'salad', 'sandwich', 'wrap', 'soup', 'bowl', 'midday',
    'dal', 'sabzi', 'khichdi', 'thali',
  ]
  const dinnerWords = [
    'dinner', 'pasta', 'curry', 'steak', 'roast', 'casserole', 'stir fry',
    'evening meal', 'supper', 'biryani', 'pulao', 'butter chicken',
    'palak paneer', 'paneer', 'roti', 'naan',
  ]

  if (dessertWords.some(w => text.includes(w))) return 'snack'   // desserts → snack
  if (snackWords.some(w => text.includes(w)))   return 'snack'
  if (breakfastWords.some(w => text.includes(w))) return 'breakfast'
  if (lunchWords.some(w => text.includes(w)))   return 'lunch'
  if (dinnerWords.some(w => text.includes(w)))  return 'dinner'
  return null
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { url, caption: prefetchedCaption } = body

    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 })
    }

    const isYouTube   = url.includes('youtube.com') || url.includes('youtu.be')
    const isInstagram = url.includes('instagram.com')

    if (!isYouTube && !isInstagram) {
      return NextResponse.json(
        { error: 'Only YouTube and Instagram URLs are supported' },
        { status: 400 }
      )
    }

    let reelData: any

    if (isYouTube) {
      const videoId = parseYouTubeId(url)
      if (!videoId) return NextResponse.json({ error: 'Could not parse YouTube video ID' }, { status: 400 })
      const video = await getVideoById(videoId)
      if (!video) return NextResponse.json({ error: 'YouTube video not found' }, { status: 404 })
      reelData = { ...video, platform: 'youtube' as const }
    } else {
      // If caption was passed from import (saved_collections.json), skip scraping
      if (prefetchedCaption) {
        // Skip restaurant/cafe reels — not cooking recipes
        if (isRestaurantContent(prefetchedCaption)) {
          return NextResponse.json({ error: 'Restaurant or cafe content — not a recipe' }, { status: 422 })
        }
        const shortcode = url.match(/\/(?:reel|p)\/([A-Za-z0-9_-]+)/)?.[1] ?? url
        // Use first line of caption as title if it looks like a dish name
        const firstLine = prefetchedCaption.split('\n')[0].replace(/[^\x00-\x7F]/g, '').trim()
        const titleGuess = firstLine.length > 3 && firstLine.length < 80 ? firstLine : 'Instagram Reel'
        reelData = {
          title:       titleGuess,
          description: prefetchedCaption,
          thumbnail:   null,
          platform:    'instagram' as const,
          url,
          videoId:     shortcode,
          channelName: '',
          duration:    '',
          shortsUrl:   url,
        }
      } else {
        reelData = await parseInstagramReel(url)
        // Skip restaurant content for manual pastes too
        if (isRestaurantContent(reelData.description)) {
          return NextResponse.json({ error: 'Restaurant or cafe content — not a recipe' }, { status: 422 })
        }
      }
    }

    const extracted = await extractMealInfo(
      reelData.title,
      reelData.description,
      isYouTube ? reelData.videoId : undefined,
      isYouTube ? 'youtube' : 'instagram'
    )

    // For Instagram: use Groq's meal type classification first (based on dish name knowledge)
    // Fall back to keyword inference only if Groq didn't classify
    const mealType = isInstagram
      ? (extracted.mealType ?? inferMealType(
          `${reelData.title} ${reelData.description} ${extracted.dishName ?? ''}`, ''
        ))
      : null

    return NextResponse.json({
      ...reelData,
      extracted,
      mealType,
    })
  } catch (error: any) {
    console.error('Extract error:', error)
    return NextResponse.json(
      { error: error.message ?? 'Extraction failed' },
      { status: 500 }
    )
  }
}
