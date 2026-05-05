import { YoutubeTranscript } from 'youtube-transcript'

export interface ExtractedMealInfo {
  dishName:    string | null
  mealType:    'breakfast' | 'lunch' | 'dinner' | 'snack' | null
  ingredients: string[]
  prepTime:    string | null
  calories:    number | null
  servings:    number | null
  method:      'groq' | 'regex'
}

// ─── Pre-process title to extract likely recipe name ─────────────────────────

// Filler words and adjectives that are never part of a dish name
const FILLER_PHRASES = [
  'how to make', 'how to cook', 'how to prepare',
  'start your day', 'start the day',
  'you need to try', 'must try', 'you have to try',
  'i made', 'i tried', 'trying', 'making',
  'my favourite', 'my favorite', 'my go-to',
  'the best', 'the most', 'the perfect',
  'comfort food', 'street food', 'soul food',
  'for dinner', 'for lunch', 'for breakfast',
  'in minutes', 'in under', 'under \\d+ min',
  'at home', 'from scratch',
  'watch till end', 'watch till the end',
  'recipe for beginners',
]

const FILLER_ADJECTIVES = [
  'tasty', 'viral', 'trending', 'amazing', 'incredible', 'unbelievable',
  'delicious', 'yummy', 'mouthwatering', 'super', 'ultra', 'mega',
  'perfect', 'ultimate', 'best ever', 'restaurant style', 'restaurant-style',
  'easy', 'simple', 'quick', 'fast', 'instant', 'no-fuss',
  'healthy', 'guilt-free', 'clean', 'light',
  'crispy', 'crunchy', 'juicy', 'tender', 'fluffy', 'creamy',  // keep these only if they're part of the actual dish name
  'homemade', 'rustic', 'authentic', 'traditional', 'classic',
  'spicy', 'cheesy',
]

function cleanTitlePreprocess(title: string): string {
  // Remove non-ASCII (emojis, special chars)
  let t = title.replace(/[^\x00-\x7F]/g, ' ').trim()

  // If pipe (|) exists — recipe name is usually after the pipe
  // e.g. "comfort food for me and my pati | dal chawal bhujiya" → "dal chawal bhujiya"
  if (t.includes('|')) {
    const parts = t.split('|').map(p => p.trim()).filter(Boolean)
    // Prefer right side unless it's generic (shorts, recipe, etc.)
    const generic = /^(shorts?|reels?|recipe|cooking|viral|easy|quick|simple|healthy)$/i
    const best = [...parts].reverse().find(p => !generic.test(p.trim())) ?? parts[parts.length - 1]
    t = best
  }

  // If dash (-) separates title from descriptor, keep only left side
  // e.g. "Pasta Primavera - Easy Weeknight Dinner" → "Pasta Primavera"
  if (t.includes(' - ')) {
    t = t.split(' - ')[0].trim()
  }

  // Remove hashtags and everything after first hashtag
  t = t.replace(/#\S+.*$/g, '').trim()

  // Remove content in parentheses or brackets
  t = t.replace(/\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '').trim()

  // Remove asterisks emphasis
  t = t.replace(/\*[^*]+\*/g, '').trim()

  // Remove time indicators at start: "30 Minute", "5 Min", "15-min"
  t = t.replace(/^\d+[\-\s]*(min(?:ute)?s?|hour?s?|hr?s?)\s*/i, '').trim()

  // Remove filler phrases (case-insensitive, whole phrase)
  for (const phrase of FILLER_PHRASES) {
    t = t.replace(new RegExp(`\\b${phrase}\\b`, 'gi'), ' ')
  }

  // Remove leading filler adjectives only (not mid-string, to preserve "Creamy Pasta")
  const adjPattern = new RegExp(
    `^(${FILLER_ADJECTIVES.join('|')})[\\s,&]+`,
    'gi'
  )
  t = t.replace(adjPattern, '').trim()

  // Remove trailing noise
  t = t.replace(/[\|\-:,\s]+$/, '').trim()

  // Collapse multiple spaces
  t = t.replace(/\s+/g, ' ').trim()

  // Title case the result
  if (t.length > 2) {
    t = t.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
  }

  return t || title
}

// ─── Fetch YouTube transcript ─────────────────────────────────────────────────

export async function fetchTranscript(videoId: string): Promise<string> {
  try {
    // Try English first
    const items = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' })
    if (items.length > 0) {
      return items.map(i => i.text).join(' ').replace(/\[.*?\]/g, '').replace(/\s+/g, ' ').trim()
    }
  } catch {}

  try {
    // Fall back to any available language
    const items = await YoutubeTranscript.fetchTranscript(videoId)
    return items.map(i => i.text).join(' ').replace(/\[.*?\]/g, '').replace(/\s+/g, ' ').trim()
  } catch {}

  return ''
}

// ─── Groq: extract dish info ──────────────────────────────────────────────────

export async function extractWithGroq(
  title:       string,
  description: string,
  transcript:  string = ''
): Promise<ExtractedMealInfo | null> {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) return null

  const preprocessedTitle = cleanTitlePreprocess(title)

  const combined = [
    `Original title: ${title}`,
    `Cleaned title hint: ${preprocessedTitle}`,
    description ? `Description:\n${description}` : '',
    transcript  ? `Spoken transcript (what the creator says):\n${transcript}` : '',
  ].filter(Boolean).join('\n\n').slice(0, 4000)

  if (combined.trim().length < 10) return null

  const prompt = `You are a recipe data extractor. Extract clean meal information from this recipe video.

${combined}

Return ONLY valid JSON with exactly these fields (no markdown, no explanation):
{
  "dishName": "2-5 word clean recipe name in Title Case. Strip hashtags, emojis, time indicators, creator phrases. Examples: 'Dal Chawal Bhujiya', 'Creamy Tuscan Chicken', 'Mango Sheera', 'Orange Possets'",
  "mealType": "Use your knowledge of the dish name to classify. One of: breakfast, lunch, dinner, snack. Examples: Palak Paneer→dinner, Biryani→dinner, Dal Chawal→lunch, Pasta→dinner, Sandwich→lunch, Pancakes→breakfast, Oatmeal→breakfast, Idli→breakfast, Custard→snack, Halwa→snack, Sheera→snack, Posset→snack, Cake→snack, Cookie→snack, Brownie→snack, Ice cream→snack. When in doubt use dinner for main dishes and snack for sweets/desserts.",
  "ingredients": ["list every ingredient with quantity mentioned in description OR spoken in transcript, max 15"],
  "prepTime": "e.g. '20 minutes' or null",
  "servings": number or null
}

Rules:
- dishName pipe rule: "X | Y" → use Y. "X - Y" → use X
- Strip: tasty, viral, easy, simple, quick, healthy, perfect, amazing, homemade, how to make, must try
- NEVER start dishName with a number
- ingredients: extract from BOTH description and spoken transcript
- If not a food video return: {"error": "not_food"}
- NEVER include calories in this response`

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model:       'llama-3.1-8b-instant',
        messages:    [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens:  800,
      }),
    })

    if (!res.ok) return null

    const data    = await res.json()
    const content = data.choices?.[0]?.message?.content ?? ''
    const cleaned = content.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
    const parsed  = JSON.parse(cleaned)

    if (parsed.error) return null

    const validMealTypes = ['breakfast', 'lunch', 'dinner', 'snack']
    return {
      dishName:    typeof parsed.dishName === 'string' ? parsed.dishName.trim() : null,
      mealType:    validMealTypes.includes(parsed.mealType) ? parsed.mealType : null,
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients.filter(Boolean) : [],
      prepTime:    typeof parsed.prepTime === 'string' && parsed.prepTime !== 'null'
                     ? parsed.prepTime : null,
      calories:    null,
      servings:    typeof parsed.servings === 'number' ? parsed.servings : null,
      method:      'groq',
    }
  } catch {
    return null
  }
}

// ─── Groq: estimate calories from ingredients ────────────────────────────────

export async function estimateCaloriesWithGroq(
  dishName:    string,
  ingredients: string[]
): Promise<number | null> {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey || ingredients.length === 0) return null

  const prompt = `Estimate the approximate calories per serving for this recipe.

Dish: ${dishName}
Ingredients: ${ingredients.join(', ')}

Reply with ONLY a single integer number (the estimated calories per serving). No text, no explanation, just the number.
If you cannot estimate, reply with 0.`

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model:       'llama-3.1-8b-instant',
        messages:    [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens:  10,
      }),
    })

    if (!res.ok) return null

    const data    = await res.json()
    const text    = data.choices?.[0]?.message?.content?.trim() ?? ''
    const cal     = parseInt(text.replace(/\D/g, ''))
    return (!isNaN(cal) && cal > 0) ? cal : null
  } catch {
    return null
  }
}

// ─── Regex fallback ───────────────────────────────────────────────────────────

export function extractWithRegex(text: string): ExtractedMealInfo {
  const lines = text.split('\n')

  const startIdx = lines.findIndex(l => /^ingredients?:?\s*$/i.test(l.trim()))
  const endIdx   = lines.findIndex(
    (l, i) => i > startIdx && /^(instructions?|directions?|method|steps?|how to):?\s*$/i.test(l.trim())
  )

  const searchLines = startIdx >= 0
    ? lines.slice(startIdx + 1, endIdx > startIdx ? endIdx : startIdx + 25)
    : lines

  const ingredients = searchLines
    .map(l => l.trim())
    .filter(l => /^[-•*✓\d]/.test(l) && l.length > 2)
    .map(l => l.replace(/^[-•*✓\d.)\s]+/, '').trim())
    .filter(l => l.length > 2 && l.length < 120)
    .slice(0, 15)

  const timeMatch =
    text.match(/(?:prep|cook|total|ready in|takes?)[:\s]*(\d+)\s*(min(?:utes?)?|hr?s?|hours?)/i) ??
    text.match(/(\d+)[- ]min(?:ute)?s?\s+(?:recipe|meal|dish)/i)
  const prepTime = timeMatch ? `${timeMatch[1]} ${timeMatch[2] ?? 'minutes'}` : null

  const calMatch = text.match(/(\d{2,4})\s*(?:cal(?:ories?)?|kcal)/i)
  const calories = calMatch ? parseInt(calMatch[1]) : null

  const servMatch = text.match(/(?:serves?|servings?|portions?|makes?)[:\s]*(\d+)/i)
  const servings  = servMatch ? parseInt(servMatch[1]) : null

  return { dishName: null, mealType: null, ingredients, prepTime, calories, servings, method: 'regex' }
}

// ─── Main entry point ─────────────────────────────────────────────────────────

export async function extractMealInfo(
  title:       string,
  description: string,
  videoId?:    string,
  platform:    'youtube' | 'instagram' = 'youtube'
): Promise<ExtractedMealInfo> {
  let transcript = ''

  if (platform === 'youtube' && videoId) {
    transcript = await fetchTranscript(videoId)
  }

  // Step 1: extract dish info + ingredients
  const groqResult = await extractWithGroq(title, description, transcript)

  let result: ExtractedMealInfo
  if (groqResult && (groqResult.dishName || groqResult.ingredients.length > 0)) {
    result = groqResult
  } else {
    const combined = [description, transcript].filter(Boolean).join('\n')
    result = extractWithRegex(combined)
    // Try to get at least a clean dish name even on regex fallback
    if (!result.dishName) {
      result.dishName = cleanTitlePreprocess(title) || null
    }
  }

  // Step 2: estimate calories from ingredients if not already known
  if (!result.calories && result.ingredients.length > 0) {
    const dishForCalc = result.dishName ?? cleanTitlePreprocess(title)
    result.calories = await estimateCaloriesWithGroq(dishForCalc, result.ingredients)
  }

  return result
}
