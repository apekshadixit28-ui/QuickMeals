'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import ReelGrid from '@/components/reels/ReelGrid'
import ReelDetailPanel from '@/components/reels/ReelDetailPanel'
import ImportInstagram from '@/components/dashboard/ImportInstagram'
import { YouTubeReel } from '@/lib/youtube'
import { ExtractedMealInfo } from '@/lib/extract'

type ReelWithExtract = YouTubeReel & { extracted?: ExtractedMealInfo; id?: string }
type MealFilter    = 'all' | 'breakfast' | 'lunch' | 'dinner' | 'snack'
type PlatformTab   = 'all' | 'youtube' | 'instagram'

function normaliseReel(r: any): ReelWithExtract {
  return {
    id:          r.id,
    videoId:     r.video_id,
    platform:    r.platform,
    title:       r.title,
    thumbnail:   r.thumbnail_url ?? '',
    channelName: r.channel_name  ?? '',
    url:         r.url,
    description: '',
    duration:    '',
    shortsUrl:   r.platform === 'youtube'
      ? `https://www.youtube.com/shorts/${r.video_id}`
      : r.url,
    extracted: {
      dishName:    null,
      mealType:    null,
      ingredients: r.ingredients ?? [],
      prepTime:    r.prep_time   ?? null,
      calories:    r.calories    ?? null,
      servings:    r.servings    ?? null,
      method:      'regex' as const,
    },
  }
}

export default function DashboardPage() {
  const [reels, setReels]           = useState<ReelWithExtract[]>([])
  const [loading, setLoading]       = useState(true)
  const [platformTab, setPlatform]  = useState<PlatformTab>('all')
  const [mealFilter, setMealFilter] = useState<MealFilter>('all')
  const [search, setSearch]         = useState('')
  const [expanded, setExpanded]     = useState<ReelWithExtract | null>(null)
  const [urlInput, setUrlInput]         = useState('')
  const [urlLoading, setUrlLoading]     = useState(false)
  const [urlError, setUrlError]         = useState<string | null>(null)
  const [toast, setToast]               = useState<string | null>(null)
  const [reextracting, setReextracting] = useState(false)

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  async function fetchLibrary() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (mealFilter !== 'all') params.set('meal_type', mealFilter)
      if (platformTab !== 'all') params.set('platform', platformTab)
      const res = await fetch(`/api/reels?${params}`)
      const data = await res.json()
      if (res.ok) setReels(data.reels.map(normaliseReel))
    } finally {
      setLoading(false)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchLibrary() }, [platformTab, mealFilter])

  async function handleDelete(reel: ReelWithExtract) {
    if (!reel.id) return
    const res = await fetch(`/api/reels/${reel.id}`, { method: 'DELETE' })
    if (res.ok) {
      setReels(prev => prev.filter(r => r.id !== reel.id))
      if (expanded?.id === reel.id) setExpanded(null)
      showToast('Removed from library')
    }
  }

  async function handleReextract() {
    setReextracting(true)
    showToast('Re-extracting ingredients for all saved reels… this may take a minute')
    try {
      const res  = await fetch('/api/reels/reextract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      const data = await res.json()
      if (res.ok) {
        showToast(`✓ ${data.message}`)
        fetchLibrary()
      } else {
        showToast(data.error ?? 'Re-extraction failed')
      }
    } catch {
      showToast('Re-extraction failed — try again')
    } finally {
      setReextracting(false)
    }
  }

  async function handleAddUrl(e: React.FormEvent) {
    e.preventDefault()
    if (!urlInput.trim()) return
    setUrlLoading(true)
    setUrlError(null)
    try {
      const extractRes = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim() }),
      })
      const extracted = await extractRes.json()
      if (!extractRes.ok) throw new Error(extracted.error)

      const saveRes = await fetch('/api/reels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(extracted),
      })
      if (saveRes.ok) {
        setUrlInput('')
        showToast('Reel added to your library ✓')
        fetchLibrary()
      } else if (saveRes.status === 409) {
        showToast('Already in your library')
      } else {
        throw new Error('Failed to save')
      }
    } catch (err: any) {
      setUrlError(err.message)
    } finally {
      setUrlLoading(false)
    }
  }

  const youtubeCount   = reels.filter(r => r.platform === 'youtube').length
  const instagramCount = reels.filter(r => r.platform === 'instagram').length

  const filtered = reels.filter(r =>
    search === '' ||
    r.title.toLowerCase().includes(search.toLowerCase()) ||
    r.extracted?.ingredients?.some(i => i.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm px-5 py-3 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Library</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {reels.length} saved meals
            {youtubeCount > 0 && ` · ${youtubeCount} YouTube`}
            {instagramCount > 0 && ` · ${instagramCount} Instagram`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleReextract}
            disabled={reextracting || reels.length === 0}
            title="Re-fetch ingredients, calories and prep time for all saved reels"
          >
            {reextracting ? '⏳ Refreshing…' : '🔄 Refresh ingredients'}
          </Button>
          <Button className="bg-orange-500 hover:bg-orange-600" asChild>
            <Link href="/quiz">+ Find more meals</Link>
          </Button>
        </div>
      </div>

      {/* Import from Instagram */}
      <div className="mb-4">
        <ImportInstagram onComplete={fetchLibrary} />
      </div>

      {/* Add by URL */}
      <form onSubmit={handleAddUrl} className="bg-white border border-gray-200 rounded-2xl p-4 mb-6">
        <p className="text-sm font-medium text-gray-700 mb-2">
          📎 Paste a YouTube or Instagram reel URL
        </p>
        <div className="flex gap-2">
          <Input
            type="url"
            placeholder="https://youtube.com/shorts/... or https://instagram.com/reel/..."
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" className="bg-orange-500 hover:bg-orange-600 flex-shrink-0" disabled={urlLoading}>
            {urlLoading ? 'Adding…' : 'Add'}
          </Button>
        </div>
        {urlError && <p className="text-xs text-red-500 mt-2">{urlError}</p>}
        <p className="text-xs text-gray-400 mt-2">
          Instagram: only public reels work. Saves go to your Instagram section.
        </p>
      </form>

      {/* Platform tabs */}
      <div className="flex flex-col gap-3 mb-4">
        <Tabs value={platformTab} onValueChange={v => { setPlatform(v as PlatformTab); setMealFilter('all') }}>
          <TabsList>
            <TabsTrigger value="all">All ({reels.length})</TabsTrigger>
            <TabsTrigger value="youtube">▶️ YouTube ({youtubeCount})</TabsTrigger>
            <TabsTrigger value="instagram">📸 Instagram ({instagramCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Meal type sub-filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Tabs value={mealFilter} onValueChange={v => setMealFilter(v as MealFilter)}>
            <TabsList>
              {(['all','breakfast','lunch','dinner','snack'] as MealFilter[]).map(t => (
                <TabsTrigger key={t} value={t} className="capitalize text-xs">
                  {t === 'all' ? 'All meals' : t}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Input
            placeholder="Search by name or ingredient…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="sm:max-w-xs"
          />
        </div>
      </div>

      {/* Instagram empty state hint */}
      {platformTab === 'instagram' && !loading && instagramCount === 0 && (
        <div className="bg-pink-50 border border-pink-200 rounded-xl px-4 py-4 mb-6 text-sm text-pink-700">
          <p className="font-medium mb-1">No Instagram reels saved yet</p>
          <p>Paste any public Instagram reel URL in the box above to add it to your library.
            Once saved, you can select <strong>&quot;My Instagram Reels&quot;</strong> in the quiz to get suggestions from them.</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && reels.length === 0 && platformTab !== 'instagram' && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="text-5xl mb-4">📭</div>
          <p className="text-gray-500 font-medium">Your library is empty</p>
          <p className="text-gray-400 text-sm mt-1 mb-6">Take the quiz to find meals and save them here</p>
          <Button className="bg-orange-500 hover:bg-orange-600" asChild>
            <Link href="/quiz">Find my meals</Link>
          </Button>
        </div>
      )}

      <ReelGrid
        reels={filtered}
        loading={loading}
        savedIds={new Set(reels.map(r => r.videoId))}
        onSave={handleDelete}
        onDelete={handleDelete}
        onExpand={setExpanded}
      />

      <ReelDetailPanel
        reel={expanded}
        saved={true}
        onSave={handleDelete}
        onDelete={handleDelete}
        onClose={() => setExpanded(null)}
      />
    </div>
  )
}
