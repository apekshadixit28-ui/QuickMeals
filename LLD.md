# LLD — QuickMeals v2 (Low Level Design)

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        USER BROWSER                          │
│              Next.js App (React + Tailwind CSS)              │
│                                                              │
│  Questionnaire → Results Grid → Reel Detail → Meal Library  │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS
┌────────────────────────▼────────────────────────────────────┐
│                  Next.js API Routes                          │
│           (Serverless — Vercel free tier)                    │
│                                                              │
│  /api/search         → build query + call YouTube API        │
│  /api/extract        → parse description with Groq           │
│  /api/reels/         → CRUD user's saved reel library        │
│  /api/mealplan/      → generate weekly plan                  │
│  /api/instagram/     → scrape public Instagram reel          │
└───────┬──────────────────┬──────────────────────────────────┘
        │                  │
┌───────▼──────┐  ┌────────▼──────────────┐  ┌──────────────┐
│  YouTube     │  │  Groq API (free)       │  │ USDA Food    │
│  Data API v3 │  │  LLaMA 3.1 8B          │  │ Data API     │
│  (free)      │  │  Description parsing   │  │ (free)       │
└──────────────┘  └────────────────────────┘  └──────────────┘
        │
┌───────▼──────────────────────────────────────────────────┐
│               Supabase (free tier)                        │
│   PostgreSQL + Auth + Vercel KV (query result cache)      │
└───────────────────────────────────────────────────────────┘
```

---

## 2. Tech Stack

| Layer | Technology | Cost | Reason |
|-------|-----------|------|--------|
| Frontend | Next.js 14 App Router | Free | SSR + API routes in one |
| Styling | Tailwind CSS + shadcn/ui | Free | Fast, polished UI |
| Auth | Supabase Auth | Free tier | Email + Google OAuth |
| Database | Supabase PostgreSQL | Free tier (500MB) | Stores library + plans |
| Caching | Vercel KV (Redis) | Free tier (30k req/month) | Cache YouTube results |
| Video Search | YouTube Data API v3 | Free (10k units/day) | Primary reel source |
| AI Extraction | Groq API (LLaMA 3.1 8B) | Free (14,400 req/day) | Parse descriptions |
| Nutrition | USDA FoodData Central | Free (no key needed) | Calorie lookup fallback |
| Deployment | Vercel | Free tier | Zero-config Next.js |

---

## 3. Questionnaire → Search Query Mapping

This is the core "intelligence" of the app — no AI needed, just a mapping table.

```typescript
// lib/queryBuilder.ts

interface Answers {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  hunger:   'light' | 'normal' | 'heavy';
  time:     'under10' | '10to30' | '30to60' | 'anytime';
  mood:     'comfort' | 'healthy' | 'adventurous' | 'quickeasy';
  cuisine:  'any' | 'indian' | 'italian' | 'mexican' | 'asian' | 'american' | 'mediterranean';
  dietary:  'none' | 'vegetarian' | 'vegan' | 'glutenfree' | 'highprotein';
}

const HUNGER_TERMS = {
  light:  ['light', 'simple', 'low calorie'],
  normal: ['easy', 'homemade'],
  heavy:  ['hearty', 'filling', 'rich'],
};

const TIME_TERMS = {
  under10: ['5 minute', '10 minute', 'no cook'],
  '10to30': ['15 minute', '20 minute', '30 minute', 'quick'],
  '30to60': ['45 minute', 'one pot', 'weeknight'],
  anytime:  ['slow cooker', 'baked', 'roasted'],
};

const MOOD_TERMS = {
  comfort:    ['comfort food', 'cheesy', 'cozy'],
  healthy:    ['healthy', 'clean eating', 'nutritious'],
  adventurous:['unique', 'fusion', 'new recipe'],
  quickeasy:  ['beginner', 'simple', 'easy'],
};

export function buildSearchQuery(answers: Answers): string {
  const parts: string[] = [];

  // Pick one term from each category randomly for variety
  parts.push(pick(HUNGER_TERMS[answers.hunger]));
  parts.push(pick(TIME_TERMS[answers.time]));
  parts.push(pick(MOOD_TERMS[answers.mood]));

  if (answers.cuisine !== 'any') parts.push(answers.cuisine);
  if (answers.dietary !== 'none') parts.push(answers.dietary);

  parts.push(answers.mealType);
  parts.push('recipe');  // always append "recipe"

  return parts.join(' ');
  // Example output: "light 10 minute healthy indian breakfast recipe"
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
```

---

## 4. YouTube Data API Integration

```typescript
// lib/youtube.ts

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

export interface YouTubeReel {
  videoId:     string;
  title:       string;
  description: string;
  thumbnail:   string;
  channelName: string;
  duration:    string;   // ISO 8601, e.g. "PT8M30S"
  publishedAt: string;
  url:         string;   // https://youtube.com/watch?v=...
  shortsUrl:   string;   // https://youtube.com/shorts/...
}

export async function searchFoodReels(
  query: string,
  maxResults = 12
): Promise<YouTubeReel[]> {
  // Step 1: Search for videos
  const searchRes = await fetch(
    `${YOUTUBE_API_BASE}/search?` +
    new URLSearchParams({
      part: 'snippet',
      q: query,
      type: 'video',
      videoDuration: 'short',       // under 4 minutes (Shorts range)
      maxResults: String(maxResults),
      relevanceLanguage: 'en',
      key: process.env.YOUTUBE_API_KEY!,
    })
  );
  const searchData = await searchRes.json();
  const videoIds = searchData.items.map((i: any) => i.id.videoId).join(',');

  // Step 2: Get full details (description + duration) for each video
  const detailRes = await fetch(
    `${YOUTUBE_API_BASE}/videos?` +
    new URLSearchParams({
      part: 'snippet,contentDetails',
      id: videoIds,
      key: process.env.YOUTUBE_API_KEY!,
    })
  );
  const detailData = await detailRes.json();

  return detailData.items.map((v: any) => ({
    videoId:     v.id,
    title:       v.snippet.title,
    description: v.snippet.description,
    thumbnail:   v.snippet.thumbnails.high?.url ?? v.snippet.thumbnails.default.url,
    channelName: v.snippet.channelTitle,
    duration:    v.contentDetails.duration,
    publishedAt: v.snippet.publishedAt,
    url:         `https://www.youtube.com/watch?v=${v.id}`,
    shortsUrl:   `https://www.youtube.com/shorts/${v.id}`,
  }));
}
```

**YouTube API unit cost:**
- `search.list` = 100 units per call
- `videos.list` = 1 unit per call
- Per questionnaire submission = ~101 units
- Free quota = 10,000 units/day → supports ~99 searches/day before caching

**With caching (Vercel KV):** cache results by query string for 24 hours → same query hits only counted once, supporting far more users.

---

## 5. Description Extraction Pipeline

```typescript
// lib/extract.ts

export interface ExtractedMealInfo {
  ingredients:  string[];   // ["2 cups flour", "1 egg", ...]
  prepTime:     string | null;  // "15 minutes"
  calories:     number | null;  // 450
  servings:     number | null;  // 2
  method:       'groq' | 'regex';  // how extraction was done
}

// --- Step 1: Try Groq AI first ---
export async function extractWithGroq(
  title: string,
  description: string
): Promise<ExtractedMealInfo | null> {
  const prompt = `
Extract structured meal information from this YouTube recipe video.
Title: ${title}
Description: ${description}

Return ONLY valid JSON (no markdown) with this shape:
{
  "ingredients": ["string array of ingredients with amounts"],
  "prepTime": "string like '15 minutes' or null",
  "calories": number or null,
  "servings": number or null
}
If not a food video, return: {"error": "not_food"}
`;

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.1-8b-instant',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      max_tokens: 500,
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  try {
    const parsed = JSON.parse(data.choices[0].message.content);
    if (parsed.error) return null;
    return { ...parsed, method: 'groq' };
  } catch {
    return null;
  }
}

// --- Step 2: Regex fallback ---
export function extractWithRegex(description: string): ExtractedMealInfo {
  const lines = description.split('\n');

  // Ingredients: lines starting with -, •, *, or numbered, inside ingredients section
  const ingredientStart = lines.findIndex(l =>
    /ingredients?:/i.test(l)
  );
  const ingredientEnd = lines.findIndex((l, i) =>
    i > ingredientStart && /instructions?:|method:|directions?:|steps?:/i.test(l)
  );
  const ingredientLines = ingredientStart >= 0
    ? lines.slice(ingredientStart + 1, ingredientEnd > 0 ? ingredientEnd : ingredientStart + 20)
    : lines;

  const ingredients = ingredientLines
    .filter(l => /^[\-•*\d]/.test(l.trim()) && l.trim().length > 3)
    .map(l => l.replace(/^[\-•*\d.)\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 15);

  // Prep time
  const timeMatch = description.match(
    /(?:prep|cook|total|ready in|takes?)[\s:]*(\d+)\s*(min(?:utes?)?|hr?s?|hours?)/i
  ) || description.match(/(\d+)[\s-]*min(?:ute)?s?\s+recipe/i);
  const prepTime = timeMatch ? `${timeMatch[1]} ${timeMatch[2] || 'minutes'}` : null;

  // Calories
  const calMatch = description.match(/(\d{2,4})\s*(?:cal(?:ories?)?|kcal)/i);
  const calories = calMatch ? parseInt(calMatch[1]) : null;

  // Servings
  const servMatch = description.match(/(?:serves?|servings?|portions?|makes?)\s*:?\s*(\d+)/i);
  const servings = servMatch ? parseInt(servMatch[1]) : null;

  return { ingredients, prepTime, calories, servings, method: 'regex' };
}

// --- Combined: try Groq, fall back to regex ---
export async function extractMealInfo(
  title: string,
  description: string
): Promise<ExtractedMealInfo> {
  const groqResult = await extractWithGroq(title, description);
  return groqResult ?? extractWithRegex(description);
}
```

---

## 6. API Routes

### POST `/api/search`
Main endpoint — takes questionnaire answers, returns matching reels with extracted info.

```typescript
// Request
{
  answers: Answers  // from questionnaire
}

// Flow:
// 1. Build search query from answers
// 2. Check Vercel KV cache for this query (TTL: 24h)
// 3. If cache miss: call YouTube API
// 4. For each video: call extractMealInfo(title, description)
// 5. Store in cache
// 6. Return results

// Response
{
  query: string,
  reels: Array<{
    videoId: string,
    title: string,
    thumbnail: string,
    channelName: string,
    url: string,
    shortsUrl: string,
    duration: string,        // human-readable: "8:30"
    extracted: ExtractedMealInfo
  }>
}
```

### POST `/api/extract`
Extract info from a user-provided YouTube or Instagram URL.

```typescript
// Request
{ url: string }

// Flow:
// 1. Detect platform (YouTube vs Instagram)
// YouTube: fetch video details via videos.list API
// Instagram: fetch public page og:description meta tag
// 2. Run extractMealInfo on the description
// 3. Return structured result
```

### GET/POST/PATCH/DELETE `/api/reels`
CRUD for the user's saved reel library. Same as v1.

### POST `/api/mealplan/generate`
Same as v1 — assign saved reels to a weekly calendar.

---

## 7. Caching Strategy (Vercel KV)

```typescript
// lib/cache.ts
import { kv } from '@vercel/kv';

const CACHE_TTL = 60 * 60 * 24; // 24 hours in seconds

export async function getCachedResults(query: string) {
  return kv.get<ReelResult[]>(`search:${query}`);
}

export async function setCachedResults(query: string, results: ReelResult[]) {
  await kv.set(`search:${query}`, results, { ex: CACHE_TTL });
}
```

---

## 8. Database Schema

### Table: `profiles`
```sql
CREATE TABLE profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id),
  display_name TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);
```

### Table: `saved_reels`
```sql
CREATE TABLE saved_reels (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES profiles(id) ON DELETE CASCADE,
  platform      TEXT CHECK (platform IN ('youtube', 'instagram')),
  video_id      TEXT NOT NULL,       -- YouTube videoId or Instagram shortcode
  url           TEXT NOT NULL,
  thumbnail_url TEXT,
  title         TEXT NOT NULL,
  channel_name  TEXT,

  -- meal classification (from questionnaire context or user edit)
  meal_type     TEXT CHECK (meal_type IN ('breakfast','lunch','dinner','snack')),
  cuisine       TEXT,

  -- extracted data
  ingredients   TEXT[],
  prep_time     TEXT,
  calories      INTEGER,
  servings      INTEGER,

  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_saved_reels_user ON saved_reels(user_id);
CREATE INDEX idx_saved_reels_meal_type ON saved_reels(user_id, meal_type);
```

### Table: `meal_plans`
```sql
CREATE TABLE meal_plans (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  week_start  DATE NOT NULL,
  plan_data   JSONB NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now()
);
```

---

## 9. Frontend Component Tree

```
app/
├── page.tsx                        # Landing + "Start" CTA
├── quiz/
│   └── page.tsx                    # Questionnaire (4–6 questions, step by step)
├── results/
│   └── page.tsx                    # Grid of matching reels
├── reel/
│   └── [videoId]/page.tsx          # Reel detail: embed + ingredients + info
├── dashboard/
│   ├── page.tsx                    # Saved reels library
│   └── mealplan/page.tsx           # Weekly meal plan
└── auth/
    ├── login/page.tsx
    └── signup/page.tsx

components/
├── quiz/
│   ├── QuizStepper.tsx             # Progress bar + step counter
│   ├── QuizQuestion.tsx            # Single question with option cards
│   └── OptionCard.tsx              # Clickable answer option (icon + label)
├── reels/
│   ├── ReelCard.tsx                # Video thumbnail, title, tags, top ingredients
│   ├── ReelGrid.tsx                # Responsive grid of ReelCards
│   ├── ReelDetailPanel.tsx         # Expanded view: embed, full ingredient list, macros
│   └── IngredientsChecklist.tsx    # Interactive checkboxes for ingredients
├── layout/
│   ├── Navbar.tsx
│   └── Footer.tsx
└── mealplan/
    ├── WeeklyGrid.tsx
    └── PlanSlot.tsx
```

---

## 10. Questionnaire UX Flow

Each question is shown one at a time as a full-screen card (mobile-friendly). User taps an option to advance. No "Next" button — selection auto-advances.

```
Screen 1: "What meal is this for?"
  [🌅 Breakfast]  [☀️ Lunch]  [🌙 Dinner]  [🍎 Snack]

Screen 2: "How hungry are you right now?"
  [🥗 Light & quick]  [🍽️ Normal]  [🍖 Famished]

Screen 3: "How much time do you have?"
  [⚡ Under 10 min]  [🕐 10–30 min]  [🕕 30–60 min]  [♾️ I have time]

Screen 4: "What's your vibe?"
  [🛋️ Comfort food]  [🥦 Healthy]  [🌍 Try something new]  [⚡ Quick & easy]

Screen 5: "Cuisine preference?"
  [🌏 Any]  [🇮🇳 Indian]  [🍕 Italian]  [🌮 Mexican]  [🍜 Asian]  [🇺🇸 American]

Screen 6 (optional): "Any dietary needs?"
  [None]  [Vegetarian]  [Vegan]  [No gluten]  [High protein]

→ Submit → Loading screen ("Finding your perfect meals...") → Results
```

---

## 11. ReelCard Component Design

```
┌────────────────────────────────────────┐
│  [YouTube Thumbnail]                   │
│                               [▶ 8:30] │
├────────────────────────────────────────┤
│  Creamy Tuscan Pasta                   │
│  by Tasty Shorts                       │
│                                        │
│  🍽️ Dinner  •  🌍 Italian  •  ⚡ Easy  │
│                                        │
│  🕐 20 min    🔥 480 cal    👤 2 serv  │
│                                        │
│  Ingredients: pasta, spinach, cream,   │
│  sun-dried tomatoes, garlic...         │
│                                        │
│  [Watch Reel ↗]     [+ Save]           │
└────────────────────────────────────────┘
```

---

## 12. Instagram URL Parsing (Optional Feature)

No API key required — uses public page scraping:

```typescript
// lib/instagram.ts
export async function parseInstagramReel(url: string) {
  // Fetch the public Instagram page
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bot)' }
  });
  const html = await res.text();

  // Extract Open Graph meta tags
  const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/);
  const descMatch  = html.match(/<meta property="og:description" content="([^"]+)"/);
  const imgMatch   = html.match(/<meta property="og:image" content="([^"]+)"/);

  return {
    title:       titleMatch?.[1] ?? 'Instagram Reel',
    description: descMatch?.[1]  ?? '',
    thumbnail:   imgMatch?.[1]   ?? null,
    url,
    platform:    'instagram' as const,
  };
}
```

---

## 13. Environment Variables

```env
# YouTube
YOUTUBE_API_KEY=               # From Google Cloud Console (free)

# Groq (free AI)
GROQ_API_KEY=                  # From console.groq.com (free)

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Vercel KV (caching)
KV_URL=                        # Auto-set by Vercel KV addon
KV_REST_API_URL=
KV_REST_API_TOKEN=

NEXT_PUBLIC_APP_URL=https://instameals.app
```

---

## 14. Key TypeScript Types

```typescript
// types/index.ts

export type MealType  = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Platform  = 'youtube' | 'instagram';

export interface QuizAnswers {
  mealType: MealType;
  hunger:   'light' | 'normal' | 'heavy';
  time:     'under10' | '10to30' | '30to60' | 'anytime';
  mood:     'comfort' | 'healthy' | 'adventurous' | 'quickeasy';
  cuisine:  'any' | 'indian' | 'italian' | 'mexican' | 'asian' | 'american' | 'mediterranean';
  dietary:  'none' | 'vegetarian' | 'vegan' | 'glutenfree' | 'highprotein';
}

export interface ExtractedMealInfo {
  ingredients: string[];
  prepTime:    string | null;
  calories:    number | null;
  servings:    number | null;
  method:      'groq' | 'regex';
}

export interface Reel {
  videoId:     string;
  platform:    Platform;
  title:       string;
  thumbnail:   string;
  channelName: string;
  url:         string;
  duration:    string;          // e.g. "8:30"
  extracted:   ExtractedMealInfo;
  mealType?:   MealType;        // assigned from quiz context
  savedAt?:    string;          // ISO date if saved
}

export interface DayPlan {
  breakfast?: Reel;
  lunch?:     Reel;
  dinner?:    Reel;
}

export interface WeeklyPlan {
  weekStart: string;
  days: Record<'monday'|'tuesday'|'wednesday'|'thursday'|'friday'|'saturday'|'sunday', DayPlan>;
}
```
