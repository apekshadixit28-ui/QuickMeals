'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import ReelGrid from '@/components/reels/ReelGrid'
import ReelDetailPanel from '@/components/reels/ReelDetailPanel'
import { useUser } from '@/lib/hooks/useUser'
import { useGuestStore } from '@/store/guestStore'
import { QuizAnswers } from '@/types'
import { YouTubeReel } from '@/lib/youtube'
import { ExtractedMealInfo } from '@/lib/extract'

type ReelWithExtract = YouTubeReel & { extracted?: ExtractedMealInfo }

export default function ResultsPage() {
  const router     = useRouter()
  const { user }   = useUser()
  const guestStore = useGuestStore()

  const [answers, setAnswers]         = useState<QuizAnswers | null>(null)
  const [reels, setReels]             = useState<ReelWithExtract[]>([])
  const [query, setQuery]             = useState('')
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState<string | null>(null)
  const [expanded, setExpanded]       = useState<ReelWithExtract | null>(null)
  const [toast, setToast]             = useState<string | null>(null)
  const [instagramNote, setIgNote]    = useState<string | null>(null)

  // Map of videoId → DB row id (for logged-in unsave)
  const [savedMap, setSavedMap] = useState<Map<string, string>>(new Map())
  // Tracks which videoIds are currently mid-request (prevents double click)
  const savingRef = useRef<Set<string>>(new Set())

  const savedIds = new Set(savedMap.keys())

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  // Load already-saved videoIds for logged-in user on mount
  useEffect(() => {
    if (!user) return
    fetch('/api/reels')
      .then(r => r.json())
      .then(data => {
        if (data.reels) {
          const map = new Map<string, string>()
          data.reels.forEach((r: any) => map.set(r.video_id, r.id))
          setSavedMap(map)
        }
      })
      .catch(() => {})
  }, [user])

  // Sync guest store → savedMap
  useEffect(() => {
    if (!user) {
      const map = new Map<string, string>()
      guestStore.reels.forEach(r => map.set(r.videoId, r.videoId))
      setSavedMap(map)
    }
  }, [user, guestStore.reels])

  async function fetchReels(ans: QuizAnswers) {
    setLoading(true)
    setError(null)
    try {
      const res  = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: ans }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Search failed')
      setReels(data.reels)
      setQuery(data.query)
      setIgNote(data.instagramNote ?? null)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const stored = sessionStorage.getItem('quizAnswers')
    if (!stored) { router.push('/quiz'); return }
    const ans: QuizAnswers = JSON.parse(stored)
    setAnswers(ans)
    fetchReels(ans)
  }, [router])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const handleSave = useCallback(async (reel: ReelWithExtract) => {
    // Prevent double-click / concurrent requests for same reel
    if (savingRef.current.has(reel.videoId)) return
    savingRef.current.add(reel.videoId)

    const alreadySaved = savedMap.has(reel.videoId)

    try {
      if (user) {
        if (alreadySaved) {
          // ── Unsave ──
          const dbId = savedMap.get(reel.videoId)!
          const res  = await fetch(`/api/reels/${dbId}`, { method: 'DELETE' })
          if (res.ok) {
            setSavedMap(prev => { const m = new Map(prev); m.delete(reel.videoId); return m })
            showToast('Removed from library')
          }
        } else {
          // ── Save ──
          const res  = await fetch('/api/reels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...reel, mealType: answers?.mealType }),
          })
          if (res.ok) {
            const data = await res.json()
            const dbId = data.reel?.id ?? reel.videoId
            setSavedMap(prev => new Map(prev).set(reel.videoId, dbId))
            showToast('Saved to your library ✓')
          } else if (res.status === 409) {
            // Already saved (e.g. from a previous session) — just mark as saved
            setSavedMap(prev => new Map(prev).set(reel.videoId, reel.videoId))
            showToast('Already in your library')
          } else {
            showToast('Failed to save — try again')
          }
        }
      } else {
        // ── Guest ──
        if (alreadySaved) {
          guestStore.removeReel(reel.videoId)
          showToast('Removed from saved')
        } else {
          const ok = guestStore.saveReel(reel)
          if (ok) {
            showToast('Saved! Sign up to keep your library →')
          } else {
            showToast('Guest limit reached (10 YouTube / unlimited Instagram). Sign up to save more!')
          }
        }
      }
    } finally {
      savingRef.current.delete(reel.videoId)
    }
  }, [user, savedMap, answers, guestStore])

  const handleRefresh = useCallback(() => {
    if (answers) fetchReels(answers)
  }, [answers])

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm px-5 py-3 rounded-full shadow-lg transition-all">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Your Meal Ideas</h1>
          {query && !loading && (
            <p className="text-xs text-gray-400 mt-1">
              🔍 Searched for: <span className="italic">{query}</span>
            </p>
          )}
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" asChild>
            <Link href="/quiz">← Refine</Link>
          </Button>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading}>
            🔀 Try different
          </Button>
          {savedIds.size > 0 && (
            <Button size="sm" className="bg-orange-500 hover:bg-orange-600" asChild>
              <Link href="/dashboard">View saved ({savedIds.size})</Link>
            </Button>
          )}
        </div>
      </div>

      {/* Guest banner */}
      {!user && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 mb-6 flex items-center justify-between gap-4">
          <p className="text-sm text-orange-700">
            You&apos;re browsing as a guest — save up to 10 meals without signing up.
          </p>
          <Button size="sm" className="bg-orange-500 hover:bg-orange-600 flex-shrink-0" asChild>
            <Link href="/auth/signup">Sign up free</Link>
          </Button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 text-sm">
          {error}
          <button className="ml-3 underline font-medium" onClick={handleRefresh}>Retry</button>
        </div>
      )}

      {/* Instagram empty note */}
      {instagramNote && !loading && (
        <div className="bg-pink-50 border border-pink-200 text-pink-700 rounded-xl p-4 mb-6 text-sm">
          <p className="font-medium mb-1">📸 No Instagram reels found</p>
          <p>{instagramNote}</p>
          <a href="/dashboard" className="underline font-medium mt-2 inline-block">
            Go to My Library to add Instagram reels →
          </a>
        </div>
      )}

      {loading && (
        <p className="text-sm text-gray-400 mb-4 animate-pulse">✨ Finding the best recipes for you…</p>
      )}

      <ReelGrid
        reels={reels}
        loading={loading}
        savedIds={savedIds}
        onSave={handleSave}
        onExpand={setExpanded}
      />

      <ReelDetailPanel
        reel={expanded}
        saved={expanded ? savedIds.has(expanded.videoId) : false}
        onSave={handleSave}
        onClose={() => setExpanded(null)}
      />
    </div>
  )
}
