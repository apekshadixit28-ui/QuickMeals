# PRD — QuickMeals (v2)

## 1. Problem Statement

Deciding what to cook is hard. People want personalized meal ideas that match their mood, available time, and energy level — not a generic recipe site. They also want to see the actual cooking video (reel/short), not just a text recipe.

## 2. Vision

A web app where users answer a few simple questions about how they feel right now (mood, time, hunger level, cuisine preference), and the app instantly surfaces curated food reels from YouTube Shorts (and optionally Instagram) that match — complete with ingredients, prep steps, and calorie estimates extracted automatically.

---

## 3. What Changed from v1

| v1 | v2 |
|----|----|
| User pastes reel URLs manually | App fetches reels automatically based on user answers |
| Claude AI for extraction | Free APIs (Groq / Gemini free tier) + YouTube description parsing |
| Meal library curation | Preference-based recommendation engine |
| No quiz | Mood/preference questionnaire drives everything |
| Instagram-first | YouTube Shorts-first (free API), Instagram as optional add |

---

## 4. Goals

| Goal | Description |
|------|-------------|
| G1 | Ask users 4–6 questions about their current meal preference |
| G2 | Map answers to YouTube Shorts search queries automatically |
| G3 | Fetch and display relevant food reels/shorts from YouTube |
| G4 | Extract ingredients, prep time, and calories from video descriptions |
| G5 | Allow users to also paste their own YouTube or Instagram reel URL |
| G6 | Save favorite reels and generate a weekly meal plan |
| G7 | All free — no paid APIs |

## 5. Non-Goals (v1)

- Cooking step-by-step instructions (link out to the video)
- Live Instagram feed sync (private saved reels)
- Grocery ordering integration
- Calorie tracking over time
- Social features

---

## 6. User Flow

```
User lands on app
      │
      ▼
"What are you in the mood for?" — Preference Questionnaire (4–6 questions)
      │
      ▼
App maps answers → YouTube search keywords
      │
      ▼
YouTube Data API v3 fetches matching food Shorts/videos
      │
      ▼
App parses video descriptions → extracts ingredients, prep time, calories
      │
      ▼
Results page: grid of "Meal Cards" (thumbnail, dish name, tags, ingredients)
      │
      ├─ User clicks reel → opens YouTube in new tab
      ├─ User saves to library
      └─ User generates weekly plan from saved reels
```

---

## 7. Preference Questions (Questionnaire)

| # | Question | Options |
|---|---------|---------|
| Q1 | **What meal is this for?** | Breakfast / Lunch / Dinner / Snack |
| Q2 | **How hungry are you?** | Light & quick / Normal / Famished (heavy meal) |
| Q3 | **How much time do you have?** | Under 10 min / 10–30 min / 30–60 min / I have all day |
| Q4 | **What's your mood?** | Comfort food / Healthy & clean / Something new / Quick & easy |
| Q5 | **Any cuisine preference?** | Any / Indian / Italian / Mexican / Asian / American / Mediterranean |
| Q6 | **Dietary preference?** (optional) | None / Vegetarian / Vegan / No gluten / High protein |

These 6 answers are mapped to a YouTube search query string like:
`"easy healthy 10 minute breakfast vegetarian recipe shorts"`

---

## 8. Free APIs Used

### Primary — YouTube Data API v3
- **Cost:** FREE — 10,000 units/day quota
- **Use:** Search for food Shorts by generated keywords, get video metadata (title, description, thumbnail, channel)
- **Docs:** developers.google.com/youtube/v3

### AI Text Extraction — Groq API (Free Tier)
- **Cost:** FREE — 14,400 requests/day, rate limited but sufficient
- **Models:** LLaMA 3.1 8B (fast), Mixtral 8x7B
- **Use:** Parse YouTube video descriptions to extract structured data: ingredients, prep time, calories
- **Docs:** console.groq.com
- **Why Groq over others:** Fastest inference, most generous free tier, no credit card required to start

### Alternative AI Option — Google Gemini API (Free Tier)
- **Cost:** FREE — Gemini 1.5 Flash: 15 req/min, 1 million tokens/day
- **Use:** Same as Groq — description parsing
- **Docs:** aistudio.google.com
- **Note:** Requires a Google account, but completely free

### Nutrition Data (Optional) — USDA FoodData Central
- **Cost:** FREE — no rate limits, no key required (demo key works)
- **Use:** Look up calories for identified ingredients as a fallback
- **Docs:** fdc.nal.usda.gov/api-guide.html

### Optional — Instagram URL Parsing
- **Method:** Fetch public reel page, read og:description meta tag (no API key needed)
- **Limitation:** Works only for public reels; no automatic fetching — user must paste URL

---

## 9. User Stories

| ID | As a... | I want to... | So that... |
|----|---------|--------------|------------|
| US1 | visitor | answer a few questions about my mood | the app finds the right reels for me without me searching |
| US2 | user | see matching YouTube food reels | I can watch the recipe and decide what to cook |
| US3 | user | see ingredients extracted from the reel | I know what to buy without watching the whole video |
| US4 | user | see approximate calories and prep time | I can make informed meal choices |
| US5 | user | save a reel to my library | I can come back to it later |
| US6 | user | paste my own YouTube or Instagram reel | I can use a specific video I found myself |
| US7 | user | generate a weekly meal plan from saved reels | I have a structured plan without thinking about it |
| US8 | visitor | use the app without signing up | I can try it before committing |

---

## 10. Extraction Logic (No AI Fallback)

When Groq/Gemini is unavailable or the description is poor quality, fall back to:

1. **Ingredients** — look for lines starting with "- ", "• ", numbered lists, or text between "Ingredients:" and "Instructions:" markers
2. **Prep time** — regex scan for "10 min", "30 minutes", "1 hour", "prep: X"
3. **Calories** — regex scan for "XXX cal", "XXX kcal", "calories: XXX"
4. **Serves** — regex scan for "serves X", "X servings", "X portions"

This regex-based extraction works surprisingly well because most recipe creators follow a predictable format.

---

## 11. Success Metrics

| Metric | Target (3 months) |
|--------|------------------|
| MAU | 500 |
| Questionnaire completion rate | > 80% |
| Reels saved per user | > 5 |
| YouTube API quota used | < 70% daily |
| Extraction accuracy (spot-check) | > 75% |

---

## 12. Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| YouTube API quota (10k units/day) | Cache search results for 24h by query string; implement Vercel KV or Redis |
| Poor video descriptions (no ingredients listed) | Show what was found + link to video; degrade gracefully |
| Groq free tier rate limits | Queue requests, add 1–2 second delay between extractions; cache results |
| Instagram public scraping fragility | Keep it as optional feature; make it clearly secondary to YouTube |
| YouTube Shorts aren't all food | Add food-specific keywords to every search query; filter by video duration (< 3 min) |
