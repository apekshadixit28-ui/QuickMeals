import { NextRequest, NextResponse } from 'next/server'

const FOOD_KEYWORDS = [
  'recipe', 'recipes', 'ingredient', 'ingredients', 'cook', 'cooking', 'cooked',
  'bake', 'baked', 'baking', 'fry', 'fried', 'frying', 'grill', 'grilled',
  'roast', 'roasted', 'boil', 'steam', 'saute', 'sauteed',
  'food', 'meal', 'eat', 'eating', 'dish', 'cuisine',
  'breakfast', 'lunch', 'dinner', 'snack', 'brunch', 'dessert',
  'pasta', 'rice', 'bread', 'soup', 'salad', 'sandwich', 'pizza', 'burger',
  'chicken', 'beef', 'fish', 'prawn', 'shrimp', 'lamb', 'pork', 'mutton',
  'paneer', 'tofu', 'dal', 'curry', 'biryani', 'roti', 'naan', 'paratha',
  'cake', 'cookie', 'brownie', 'muffin', 'pancake', 'waffle', 'smoothie',
  'butter', 'oil', 'flour', 'sugar', 'salt', 'pepper', 'garlic', 'onion',
  'tomato', 'cheese', 'cream', 'milk', 'egg', 'eggs',
  'tasty', 'delicious', 'yummy', 'foodie', '#food', '#recipe', '#cooking',
]

function isFoodRelated(text: string): boolean {
  const lower = text.toLowerCase()
  return FOOD_KEYWORDS.some(kw => lower.includes(kw))
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\\n/g, ' ')
}

async function scrapeInstagramMeta(url: string): Promise<{
  title: string
  description: string
  thumbnail: string | null
}> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      },
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!res.ok) return { title: '', description: '', thumbnail: null }
    const html = await res.text()

    const titleMatch = html.match(/<meta property="og:title"\s+content="([^"]+)"/)
                   ?? html.match(/<meta content="([^"]+)"\s+property="og:title"/)
    const descMatch  = html.match(/<meta property="og:description"\s+content="([^"]+)"/)
                   ?? html.match(/<meta content="([^"]+)"\s+property="og:description"/)
    const imgMatch   = html.match(/<meta property="og:image"\s+content="([^"]+)"/)
                   ?? html.match(/<meta content="([^"]+)"\s+property="og:image"/)

    return {
      title:       decodeHtml(titleMatch?.[1] ?? ''),
      description: decodeHtml(descMatch?.[1]  ?? ''),
      thumbnail:   imgMatch?.[1] ?? null,
    }
  } catch {
    return { title: '', description: '', thumbnail: null }
  }
}

export async function POST(req: NextRequest) {
  try {
    const { urls }: { urls: string[] } = await req.json()
    if (!Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json({ error: 'No URLs provided' }, { status: 400 })
    }

    // Process in batches of 5 concurrently to avoid timeouts
    const results: {
      url: string
      title: string
      description: string
      thumbnail: string | null
      isFood: boolean
    }[] = []

    const batchSize = 5
    for (let i = 0; i < urls.length; i += batchSize) {
      const batch = urls.slice(i, i + batchSize)
      const batchResults = await Promise.all(
        batch.map(async (url) => {
          const meta  = await scrapeInstagramMeta(url)
          const text  = `${meta.title} ${meta.description}`
          const isFood = isFoodRelated(text)
          return { url, ...meta, isFood }
        })
      )
      results.push(...batchResults)
    }

    return NextResponse.json({ results })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
