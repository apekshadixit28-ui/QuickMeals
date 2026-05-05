# Step-by-Step Build Guide — QuickMeals v2

One phase at a time. Each phase is a single command you paste to Claude.
After each phase you should be able to open the browser and test something real.

---

## Accounts to create BEFORE you start

Get these set up first — all free, no credit card needed:

| Service | What for | How to get it |
|---------|---------|---------------|
| **Google Cloud Console** | YouTube Data API key | console.cloud.google.com → New Project → Enable YouTube Data API v3 → Create API Key |
| **Groq** | Free AI for text extraction | console.groq.com → Sign up → API Keys → Create |
| **Supabase** | Database + Auth | supabase.com → New Project → copy URL and anon key |
| **Vercel** | Hosting + KV cache | vercel.com → Sign up (free) |
| **GitHub** | Code repo (needed for Vercel) | github.com → New repo |

---

## Phase 1 — Project Scaffolding

### Command to give Claude:
```
Initialize a new Next.js 14 project with App Router in the current "QuickMeals" folder.
Set it up with:
- TypeScript (strict mode)
- Tailwind CSS
- shadcn/ui — install these components: button, card, input, badge, dialog, tabs, skeleton, progress, checkbox
- @supabase/ssr and @supabase/supabase-js
- @vercel/kv
- Zustand

Create this folder structure:
  app/
    page.tsx
    quiz/page.tsx
    results/page.tsx
    dashboard/page.tsx
    dashboard/mealplan/page.tsx
    auth/login/page.tsx
    auth/signup/page.tsx
    api/search/route.ts
    api/extract/route.ts
    api/reels/route.ts
    api/reels/[id]/route.ts
    api/mealplan/generate/route.ts
  components/quiz/
  components/reels/
  components/layout/
  components/mealplan/
  lib/
  store/
  types/

Create types/index.ts with all the types from the LLD (QuizAnswers, Reel, ExtractedMealInfo, DayPlan, WeeklyPlan, Platform, MealType).

Create a .env.local file with placeholders:
  YOUTUBE_API_KEY=your_key_here
  GROQ_API_KEY=your_key_here
  NEXT_PUBLIC_SUPABASE_URL=your_url_here
  NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key_here
  SUPABASE_SERVICE_ROLE_KEY=your_key_here
  KV_URL=
  KV_REST_API_URL=
  KV_REST_API_TOKEN=
  NEXT_PUBLIC_APP_URL=http://localhost:3000

Create lib/supabase.ts with browser and server client helpers using @supabase/ssr.

Add a basic Navbar component in components/layout/Navbar.tsx with links: Home, My Library, Meal Plan.

Make app/page.tsx show a simple "Coming soon" placeholder so we can confirm the app runs.
```

**After this phase:** run `npm run dev` and confirm `localhost:3000` loads.

---

## Phase 2 — Database Setup

### Command to give Claude:
```
Create supabase/migrations/001_schema.sql with:

1. profiles table:
   - id UUID primary key references auth.users
   - display_name TEXT
   - created_at TIMESTAMPTZ default now()

2. saved_reels table:
   - id UUID primary key
   - user_id UUID references profiles(id) on delete cascade
   - platform TEXT ('youtube' or 'instagram')
   - video_id TEXT not null
   - url TEXT not null
   - thumbnail_url TEXT
   - title TEXT not null
   - channel_name TEXT
   - meal_type TEXT ('breakfast','lunch','dinner','snack')
   - cuisine TEXT
   - ingredients TEXT[]
   - prep_time TEXT
   - calories INTEGER
   - servings INTEGER
   - created_at TIMESTAMPTZ default now()

3. meal_plans table:
   - id UUID primary key
   - user_id UUID references profiles(id) on delete cascade
   - week_start DATE not null
   - plan_data JSONB not null
   - created_at TIMESTAMPTZ default now()

4. Indexes: saved_reels(user_id), saved_reels(user_id, meal_type)

5. Row Level Security on saved_reels and meal_plans:
   Users can only access their own rows (auth.uid() = user_id)

Then give me step-by-step instructions to run this SQL in the Supabase SQL Editor.
Also create lib/supabase.ts server and browser client helpers.
```

**After this phase:** open Supabase dashboard, confirm tables exist.

---

## Phase 3 — YouTube Search API

### Command to give Claude:
```
Build the YouTube search integration:

1. Create lib/youtube.ts with searchFoodReels(query: string, maxResults = 12):
   - Calls YouTube Data API v3 search.list with: part=snippet, type=video, videoDuration=short, relevanceLanguage=en
   - Then calls videos.list to get full details (description + contentDetails for duration)
   - Converts ISO 8601 duration (PT8M30S) to human-readable string ("8:30")
   - Returns YouTubeReel[] as defined in the LLD types

2. Create lib/queryBuilder.ts with buildSearchQuery(answers: QuizAnswers): string
   - Uses the mapping tables from the LLD (HUNGER_TERMS, TIME_TERMS, MOOD_TERMS)
   - Combines a random term from each relevant category
   - Always appends "recipe" and the meal type
   - Returns a clean search string

3. Create app/api/search/route.ts (POST):
   - Takes { answers: QuizAnswers } in request body
   - Validates that all required answer fields are present
   - Builds query via buildSearchQuery
   - Check Vercel KV cache for this query key (TTL 24h)
   - On cache miss: call searchFoodReels, store in KV
   - Returns { query: string, reels: YouTubeReel[] }
   - Handle YouTube API errors gracefully (quota exceeded, network error)

4. Write a test in lib/youtube.test.ts (using Node's built-in test runner) that mocks the YouTube API and verifies the query builder output for a sample set of answers.

Do not connect this to the frontend yet.
```

**After this phase:** use a tool like Postman or Thunder Client (VS Code extension) to POST `{ "answers": { "mealType": "dinner", "hunger": "normal", "time": "10to30", "mood": "healthy", "cuisine": "italian", "dietary": "none" } }` to `localhost:3000/api/search` and confirm you get YouTube reels back.

---

## Phase 4 — AI Extraction (Groq + Regex Fallback)

### Command to give Claude:
```
Build the meal info extraction pipeline:

1. Create lib/extract.ts with:
   a) extractWithGroq(title: string, description: string): Promise<ExtractedMealInfo | null>
      - Calls Groq API at https://api.groq.com/openai/v1/chat/completions
      - Uses model: "llama-3.1-8b-instant"
      - Prompt asks for JSON with: ingredients[], prepTime, calories, servings
      - If response contains {"error": "not_food"} return null
      - Handle JSON parse errors and network errors — always return null on failure

   b) extractWithRegex(description: string): ExtractedMealInfo
      - Finds ingredients section (between "Ingredients:" and "Instructions:")
      - Extracts lines starting with -, •, *, or numbers
      - Regex for prep time: matches "X min", "X minutes", "ready in X"
      - Regex for calories: matches "XXX cal", "XXX kcal", "calories: XXX"
      - Regex for servings: matches "serves X", "X servings"
      - Always returns something (empty arrays/nulls if nothing found)

   c) extractMealInfo(title: string, description: string): Promise<ExtractedMealInfo>
      - Tries Groq first, falls back to regex

2. Update app/api/search/route.ts to run extractMealInfo on each reel's description
   - Run extractions in parallel (Promise.all) for speed
   - Add a 500ms delay between Groq calls to respect rate limits

3. Create app/api/extract/route.ts (POST { url: string }):
   - Detect if URL is YouTube (contains youtube.com or youtu.be)
   - For YouTube: call YouTube videos.list to get title + description
   - For Instagram: fetch the page and extract og:title + og:description meta tags
   - Run extractMealInfo on the result
   - Return { platform, title, thumbnail, url, extracted }
```

**After this phase:** POST to `/api/extract` with a real YouTube recipe URL and confirm you get ingredients back.

---

## Phase 5 — Questionnaire UI

### Command to give Claude:
```
Build the questionnaire (quiz) UI:

1. Create components/quiz/OptionCard.tsx:
   - A large clickable card (full width on mobile, ~180px wide on desktop)
   - Shows an emoji icon (passed as prop) + label text
   - Selected state: colored border + background tint
   - Hover animation (slight scale up)
   - onClick triggers selection

2. Create components/quiz/QuizQuestion.tsx:
   - Takes: question string, options array (each with value, label, emoji), onSelect callback
   - Shows question as large heading
   - Grid of OptionCards (2 cols on mobile, 3+ on desktop)
   - Clicking an option calls onSelect and auto-advances

3. Create components/quiz/QuizStepper.tsx:
   - Progress bar showing current step / total steps
   - Step counter text: "Question 2 of 6"
   - Back button (disabled on step 1)

4. Create app/quiz/page.tsx:
   - Manages quiz state (current step, all answers so far)
   - Shows QuizStepper + QuizQuestion for current step
   - Step sequence matches the 6 questions in the LLD
   - On final answer: store answers in sessionStorage + router.push('/results')
   - Make each question slide in from the right (CSS transition) when advancing
   - Add a skip button on question 6 (dietary) since it's optional

Make this page look great on mobile — this is the primary interaction.
Use a warm, food-inspired color palette (oranges, warm yellows, earthy tones).
```

**After this phase:** open `localhost:3000/quiz` and go through all 6 questions. Confirm the last question redirects to `/results`.

---

## Phase 6 — Results Page & Reel Cards

### Command to give Claude:
```
Build the results UI:

1. Create components/reels/ReelCard.tsx:
   - Displays: thumbnail image, title (max 2 lines), channel name
   - Badges: meal type (color-coded), cuisine (if known)
   - Stats row: prep time (🕐), calories (🔥), servings (👤) — show "—" if unknown
   - Ingredients preview: first 4 ingredients as small pills, "+ X more" if there are more
   - Two action buttons: "Watch Reel ↗" (opens YouTube in new tab) and "Save +"
   - Loading skeleton variant (for when data is loading)
   - "Save +" button shows a checkmark when the reel is already saved

2. Create components/reels/ReelGrid.tsx:
   - Responsive grid: 1 col mobile, 2 cols tablet, 3 cols desktop
   - Accepts reels array + loading boolean
   - Shows 12 skeleton cards while loading

3. Create app/results/page.tsx:
   - On mount: reads answers from sessionStorage
   - Calls POST /api/search with answers
   - Shows loading state with skeleton grid
   - Shows the generated search query as a small tag ("Searching for: healthy 15 minute indian dinner recipe")
   - Shows ReelGrid when data arrives
   - "Refine" button at top takes user back to quiz
   - "Try different reels" button calls the API again with same answers (shuffles results)

4. Create components/reels/ReelDetailPanel.tsx (shown when a reel card is clicked):
   - Opens as a slide-over panel from the right (or bottom sheet on mobile)
   - Embeds the YouTube video (iframe with youtube-nocookie.com)
   - Full ingredients list with checkboxes (using components/reels/IngredientsChecklist.tsx)
   - Prep time, calories, servings in a stat grid
   - "Save to Library" button
```

**After this phase:** go through the full flow — quiz → results → see reel cards with ingredients.

---

## Phase 7 — Auth (Login / Signup)

### Command to give Claude:
```
Set up authentication with Supabase:

1. Create middleware.ts at the project root:
   - Uses @supabase/ssr to refresh session on every request
   - Protects /dashboard routes: redirect to /auth/login if not authenticated
   - Allow /quiz and /results without auth (guest mode)

2. Create app/auth/login/page.tsx:
   - Email + password login form (shadcn/ui Input + Button)
   - "Continue with Google" button using Supabase OAuth
   - Link to signup
   - Show error messages below the form

3. Create app/auth/signup/page.tsx:
   - Display name, email, password fields
   - On success: insert a row into profiles table, redirect to /dashboard
   - "Continue with Google" button

4. Create lib/hooks/useUser.ts:
   - React hook that returns { user, loading, signOut }
   - Uses Supabase client-side auth

5. Update Navbar to show:
   - "Log in" button when not authenticated
   - User's display name + "Sign out" when authenticated

6. On signup, check sessionStorage for quiz answers + any "pending save" reels
   - If found, call the relevant API to save them (migration from guest to account)
```

**After this phase:** sign up with an email and confirm you land on `/dashboard`.

---

## Phase 8 — Save Reels & Library

### Command to give Claude:
```
Build the save-to-library flow and the dashboard library view:

1. Implement save functionality in components/reels/ReelCard.tsx "Save +" button:
   - If user is authenticated: POST /api/reels with the reel data
   - If guest: store reel in Zustand guest store (localStorage), show "Create account to save permanently" toast
   - Show a success toast when saved
   - Button changes to a green checkmark "Saved" state

2. Create store/guestStore.ts using Zustand with persist middleware (localStorage):
   - State: savedReels: Reel[] (max 5 for guests)
   - Actions: saveReel, removeReel

3. Create app/api/reels/route.ts:
   - GET: return all saved_reels for authenticated user, supports ?meal_type= filter
   - POST: insert a new reel into saved_reels table

4. Create app/api/reels/[id]/route.ts:
   - PATCH: update meal_type, cuisine on a saved reel
   - DELETE: remove from saved_reels

5. Create app/dashboard/page.tsx — the saved library:
   - Tabs: All / Breakfast / Lunch / Dinner / Snack
   - ReelGrid of saved reels, fetched from GET /api/reels
   - Each card has a delete button (trash icon)
   - Empty state: "No meals saved yet — take the quiz to find some!"
   - A search bar to filter by title or ingredient

6. Add a "Paste a URL" section on the dashboard:
   - Input field + "Add" button
   - Calls POST /api/extract, then saves the extracted reel
   - Works for YouTube and public Instagram URLs
```

**After this phase:** save a reel from results page, go to dashboard, confirm it appears.

---

## Phase 9 — Meal Plan Generator

### Command to give Claude:
```
Build the weekly meal plan feature:

1. Create lib/mealplan.ts with generateWeeklyPlan(reels: Reel[]): WeeklyPlan:
   - Groups reels by meal_type
   - Shuffles each group
   - Assigns one reel per slot (breakfast/lunch/dinner) for Mon–Sun
   - If fewer than 7 reels in a category, cycles through the list (wrap around)
   - Returns WeeklyPlan object

2. Create app/api/mealplan/generate/route.ts (POST):
   - Fetches user's saved_reels
   - Calls generateWeeklyPlan
   - Saves to meal_plans table (upsert by week_start)
   - Returns the WeeklyPlan

3. Create components/mealplan/WeeklyGrid.tsx:
   - Table layout: rows = Breakfast/Lunch/Dinner, columns = Mon–Sun
   - Each cell shows a compact card: thumbnail + dish name only
   - Empty cells show a "+" placeholder
   - Clicking a cell opens ReelDetailPanel

4. Create components/mealplan/PlanSlot.tsx:
   - The individual cell in the grid
   - Has a swap button (🔄) to randomly replace this slot with another saved reel of the same meal type

5. Create app/dashboard/mealplan/page.tsx:
   - Shows week range: "May 4 – May 10, 2026"
   - "Generate Plan" button → calls API → shows WeeklyGrid
   - "Regenerate" button reshuffles
   - "Print" button: uses window.print() with a print-specific CSS that hides nav

If the user has fewer than 3 saved reels, show a message: "Save at least 3 meals to generate a plan" with a CTA to take the quiz.
```

**After this phase:** save 3+ reels, go to Meal Plan, click Generate — confirm a weekly plan appears.

---

## Phase 10 — Landing Page

### Command to give Claude:
```
Build a polished public landing page at app/page.tsx:

Sections:
1. Hero:
   - Headline: "What do you feel like eating today?"
   - Subtext: "Answer 6 quick questions — we'll find the perfect recipe reels for you, with ingredients and prep time ready to go."
   - Big "Find My Meals →" CTA button (links to /quiz)
   - Show a static screenshot/mockup of the results page (create a placeholder div styled to look like the app)

2. How It Works (3 steps):
   - 1. Answer a few questions about your mood & time
   - 2. We find matching food reels from YouTube
   - 3. Get ingredients, prep time & a weekly plan

3. Features Grid (6 cards):
   - 🎬 Real recipe videos
   - ⚡ Matched to your time
   - 🥗 Ingredients auto-extracted
   - 🔥 Calorie estimates
   - 📅 Weekly meal planning
   - 📌 Save your favorites

4. "Try it now" live demo section:
   - Mini embedded questionnaire (just 3 questions: meal type, time, mood)
   - "Show me meals" button
   - Below: shows 3 sample reel cards with real data

5. Footer: simple links, "Powered by YouTube Data API"

Use a warm food-themed hero section (orange/amber gradient).
Fully responsive. Fast — no large images without lazy loading.
```

---

## Phase 11 — Polish & Deploy

### Command to give Claude:
```
Production polish and deployment prep:

1. Add Next.js Metadata to all pages (title, description, og:image)
2. Add app/not-found.tsx — custom 404 page
3. Add app/error.tsx and app/dashboard/error.tsx — error boundaries
4. Add loading.tsx skeletons for quiz, results, and dashboard routes
5. Run next build — fix ALL TypeScript errors and warnings before proceeding
6. Create DEPLOY.md with checklist:
   a) How to push to GitHub
   b) How to import repo in Vercel
   c) List all env vars to set in Vercel dashboard (with descriptions of where to get each)
   d) How to set up Vercel KV (Upstash Redis add-on) in the Vercel dashboard
   e) How to enable Google OAuth in Supabase (Auth > Providers > Google)
   f) How to set the Supabase redirect URL to your Vercel domain
   g) How to enable the YouTube Data API in Google Cloud Console and restrict the key to your domain
```

---

## Build Order Summary

| Phase | Deliverable | Test by... |
|-------|-------------|-----------|
| 1 | Scaffolding | `localhost:3000` loads |
| 2 | Database | Tables visible in Supabase |
| 3 | YouTube API | POST `/api/search` returns reels |
| 4 | AI Extraction | POST `/api/extract` returns ingredients |
| 5 | Quiz UI | Go through all 6 questions |
| 6 | Results Page | See reel cards with ingredients |
| 7 | Auth | Sign up and log in |
| 8 | Library | Save + manage reels |
| 9 | Meal Plan | Generate a weekly plan |
| 10 | Landing | Beautiful public page |
| 11 | Deploy | Live on Vercel |

---

## Tips

- **One phase per conversation** — don't skip ahead.
- **After each phase:** tell Claude "open the browser and confirm X works before moving to Phase N+1."
- **If an API returns an error:** paste the full error text and say "fix this before continuing."
- **YouTube quota:** while developing locally, you'll rarely hit the 10k limit. Cache is important only in production.
- **Groq is optional in dev:** the regex fallback works fine for testing. Only add your Groq key when testing extraction quality.
