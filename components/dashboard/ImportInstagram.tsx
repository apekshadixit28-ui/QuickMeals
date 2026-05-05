'use client'

import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'

interface ParsedReel {
  url:            string
  caption:        string
  collectionName: string
  isFood:         boolean
}

interface ImportResult {
  total:    number
  imported: number
  skipped:  number
  failed:   number
}

interface ImportInstagramProps {
  onComplete: () => void
}

// ─── Food keyword detection ───────────────────────────────────────────────────

const FOOD_KEYWORDS = [
  'recipe', 'recipes', 'ingredient', 'ingredients', 'cook', 'cooking', 'cooked',
  'bake', 'baked', 'baking', 'fry', 'fried', 'frying', 'grill', 'grilled',
  'roast', 'roasted', 'boil', 'steam', 'saute', 'sauteed',
  'meal', 'eat', 'eating', 'dish', 'cuisine', 'homemade', 'kitchen', 'chef',
  'breakfast', 'lunch', 'dinner', 'snack', 'brunch', 'dessert',
  'pasta', 'rice', 'bread', 'soup', 'salad', 'sandwich', 'pizza', 'burger',
  'chicken', 'beef', 'fish', 'prawn', 'shrimp', 'lamb', 'pork', 'mutton',
  'paneer', 'tofu', 'dal', 'curry', 'biryani', 'roti', 'naan', 'paratha',
  'cake', 'cookie', 'brownie', 'muffin', 'pancake', 'waffle', 'smoothie',
  'butter', 'oil', 'flour', 'sugar', 'salt', 'pepper', 'garlic', 'onion',
  'tomato', 'cheese', 'cream', 'milk', 'egg', 'eggs', 'masala', 'spice',
  '#food', '#recipe', '#cooking',
  'khana', 'khaana', 'khichdi', 'sabzi', 'aloo', 'gobi', 'palak',
  'halwa', 'sheera', 'kheer', 'custard', 'posset',
]

const RESTAURANT_PHRASES = [
  'places to eat', 'food spots', 'food spot', 'must visit', 'hidden gem',
  'food guide', 'food trail', 'restaurants in', 'cafes in', 'cafe in',
  'check my comment for location', 'book a table', 'reserve a table',
  'opening hours', 'ambiance', 'ambience',
]

function isRestaurantContent(text: string): boolean {
  const lower = text.toLowerCase()
  if (RESTAURANT_PHRASES.some(p => lower.includes(p))) return true
  if (text.includes('📍') && !lower.includes('recipe') && !lower.includes('ingredient')) return true
  return false
}

function isFoodRelated(text: string): boolean {
  if (isRestaurantContent(text)) return false   // restaurant ≠ cooking recipe
  const lower = text.toLowerCase()
  return FOOD_KEYWORDS.some(kw => lower.includes(kw))
}

// ─── Parse any Instagram export format ───────────────────────────────────────

function parseInstagramExport(json: any): ParsedReel[] {
  const reels: ParsedReel[] = []
  const items = Array.isArray(json) ? json : [json]

  for (const item of items) {
    const labelValues: any[] = item?.label_values ?? []

    // ── Format A: saved_posts.json ──
    // URL and Caption are flat entries directly in label_values
    const urlEntry     = labelValues.find((lv: any) => lv?.label === 'URL')
    const captionEntry = labelValues.find((lv: any) => lv?.label === 'Caption')

    if (urlEntry?.href || urlEntry?.value) {
      const url     = urlEntry.href ?? urlEntry.value
      const caption = captionEntry?.value ?? ''
      if (url.includes('instagram.com')) {
        reels.push({ url, caption, collectionName: 'Saved Posts', isFood: isFoodRelated(caption) })
        continue
      }
    }

    // ── Format B: saved_collections.json ──
    // URL is nested inside label_values → Media dict → individual reel dicts
    const nameEntry      = labelValues.find((lv: any) => lv?.label === 'Name')
    const collectionName = nameEntry?.value ?? 'Saved'
    const mediaEntry     = labelValues.find((lv: any) => lv?.title === 'Media')

    if (mediaEntry?.dict) {
      for (const mediaItem of mediaEntry.dict) {
        if (!mediaItem?.dict) continue
        let url = '', caption = ''
        for (const field of mediaItem.dict) {
          if (field?.label === 'URL' && (field?.href || field?.value)) {
            url = field.href ?? field.value
          }
          if (field?.label === 'Caption') caption = field?.value ?? ''
        }
        if (url && url.includes('instagram.com')) {
          reels.push({ url, caption, collectionName, isFood: isFoodRelated(caption) })
        }
      }
    }
  }

  // ── Format C: legacy saved_saved_media ──
  if (reels.length === 0 && json?.saved_saved_media) {
    for (const item of json.saved_saved_media) {
      const href = item?.string_list_data?.[0]?.href ?? item?.string_map_data?.['Saved on']?.href
      if (href?.includes('instagram.com')) {
        reels.push({ url: href, caption: '', collectionName: 'Saved', isFood: true })
      }
    }
  }

  // Deduplicate by URL
  const seen: Record<string, boolean> = {}
  return reels.filter(r => {
    if (seen[r.url]) return false
    seen[r.url] = true
    return true
  })
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ImportInstagram({ onComplete }: ImportInstagramProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  const [step, setStep]           = useState<'idle' | 'preview' | 'importing' | 'done'>('idle')
  const [allReels, setAllReels]   = useState<ParsedReel[]>([])
  const [importProgress, setImportProg] = useState(0)
  const [importCurrent, setImportCurrent] = useState('')
  const [result, setResult]       = useState<ImportResult | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  const foodReels    = allReels.filter(r => r.isFood)
  const nonFoodReels = allReels.filter(r => !r.isFood)

  // Group food reels by collection
  const byCollection = foodReels.reduce<Record<string, ParsedReel[]>>((acc, r) => {
    if (!acc[r.collectionName]) acc[r.collectionName] = []
    acc[r.collectionName].push(r)
    return acc
  }, {})

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setFileError(null)

    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const json   = JSON.parse(ev.target?.result as string)
        const parsed = parseInstagramExport(json)

        if (parsed.length === 0) {
          setFileError('No Instagram links found. Make sure you uploaded saved_collections.json or saved_posts.json.')
          return
        }

        setAllReels(parsed)
        setStep('preview')
      } catch {
        setFileError('Could not read the file. Make sure it is a valid JSON file.')
      }
    }
    reader.readAsText(file)
  }

  async function startImport() {
    setStep('importing')
    setImportProg(0)

    const res: ImportResult = { total: foodReels.length, imported: 0, skipped: 0, failed: 0 }

    for (let i = 0; i < foodReels.length; i++) {
      const reel = foodReels[i]
      setImportCurrent(reel.url)
      setImportProg(Math.round(((i + 1) / foodReels.length) * 100))

      try {
        // Pass caption directly so extract route doesn't need to re-scrape
        const extractRes = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: reel.url, caption: reel.caption }),
        })
        const extracted = await extractRes.json()
        if (!extractRes.ok) { res.failed++; continue }

        const saveRes = await fetch('/api/reels', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(extracted),
        })

        if (saveRes.ok)                  res.imported++
        else if (saveRes.status === 409) res.skipped++
        else                             res.failed++
      } catch {
        res.failed++
      }

      await new Promise(r => setTimeout(r, 400))
    }

    setResult(res)
    setStep('done')
    if (res.imported > 0) onComplete()
  }

  function reset() {
    setStep('idle')
    setAllReels([])
    setImportProg(0)
    setImportCurrent('')
    setResult(null)
    setFileError(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="bg-gradient-to-r from-pink-50 to-purple-50 border border-pink-200 rounded-2xl p-5">
      <div className="flex items-start gap-3 mb-4">
        <span className="text-2xl">📸</span>
        <div>
          <h3 className="font-semibold text-gray-900">Import from Instagram</h3>
          <p className="text-sm text-gray-500 mt-0.5">
            Upload your Instagram export — we&apos;ll detect and import only your food reels
          </p>
        </div>
      </div>

      {/* ── IDLE ── */}
      {step === 'idle' && (
        <div>
          <div className="text-xs text-gray-500 bg-white rounded-xl p-3 mb-4 space-y-1 border border-pink-100">
            <p className="font-medium text-gray-700 mb-1">Upload either of these files from your Instagram export:</p>
            <p>• <strong>saved_collections.json</strong> — inside <code>your_instagram_activity/saved/</code></p>
            <p>• <strong>saved_posts.json</strong> — inside <code>your_instagram_activity/saved/</code></p>
          </div>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />
          <Button className="bg-pink-500 hover:bg-pink-600 text-white w-full" onClick={() => fileRef.current?.click()}>
            📂 Select JSON file
          </Button>
          {fileError && <p className="text-xs text-red-500 mt-2 bg-red-50 p-2 rounded-lg">{fileError}</p>}
        </div>
      )}

      {/* ── PREVIEW ── */}
      {step === 'preview' && (
        <div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-green-600">{foodReels.length}</p>
              <p className="text-xs text-green-700 font-medium">Food reels detected</p>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-gray-400">{nonFoodReels.length}</p>
              <p className="text-xs text-gray-500">Non-food (skipped)</p>
            </div>
          </div>

          {foodReels.length === 0 ? (
            <div className="text-center py-4">
              <p className="text-gray-500 text-sm">No food reels detected in your saved posts.</p>
              <Button variant="outline" className="mt-3" onClick={reset}>Try another file</Button>
            </div>
          ) : (
            <>
              {/* Show by collection */}
              <div className="max-h-48 overflow-y-auto space-y-3 mb-4">
                {Object.entries(byCollection).map(([name, reels]) => (
                  <div key={name}>
                    <p className="text-xs font-semibold text-gray-600 mb-1">
                      📁 {name} ({reels.length})
                    </p>
                    <div className="space-y-1 pl-2">
                      {reels.slice(0, 3).map((r, i) => (
                        <p key={i} className="text-xs text-gray-500 truncate">
                          ✓ {r.caption.slice(0, 60) || r.url}
                        </p>
                      ))}
                      {reels.length > 3 && (
                        <p className="text-xs text-gray-400">…and {reels.length - 3} more</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={reset}>Cancel</Button>
                <Button className="flex-1 bg-pink-500 hover:bg-pink-600 text-white" onClick={startImport}>
                  Import {foodReels.length} food reels →
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── IMPORTING ── */}
      {step === 'importing' && (
        <div>
          <p className="text-sm font-medium text-gray-700 mb-2">
            Importing {foodReels.length} food reels…
          </p>
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>Extracting recipe info</span>
            <span>{importProgress}%</span>
          </div>
          <Progress value={importProgress} className="h-2 [&>div]:bg-pink-500" />
          <p className="text-xs text-gray-400 mt-2 truncate">Processing: {importCurrent}</p>
          <p className="text-xs text-gray-400 mt-1">Keep this tab open.</p>
        </div>
      )}

      {/* ── DONE ── */}
      {step === 'done' && result && (
        <div>
          <div className="bg-white rounded-xl p-4 mb-4 border border-pink-100">
            <p className="font-semibold text-gray-900 mb-3">Import complete! 🎉</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-2xl font-bold text-green-600">{result.imported}</p>
                <p className="text-xs text-gray-500">Imported</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-400">{result.skipped}</p>
                <p className="text-xs text-gray-500">Already saved</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-red-400">{result.failed}</p>
                <p className="text-xs text-gray-500">Failed</p>
              </div>
            </div>
            {result.failed > 0 && (
              <p className="text-xs text-gray-400 mt-3">
                Failed reels are usually private or unavailable.
              </p>
            )}
          </div>
          <Button className="w-full bg-pink-500 hover:bg-pink-600 text-white" onClick={reset}>
            Import another file
          </Button>
        </div>
      )}
    </div>
  )
}
