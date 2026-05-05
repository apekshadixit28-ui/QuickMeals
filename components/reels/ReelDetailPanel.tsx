'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import IngredientsChecklist from './IngredientsChecklist'
import { YouTubeReel } from '@/lib/youtube'
import { ExtractedMealInfo } from '@/lib/extract'

type ReelWithExtract = YouTubeReel & { extracted?: ExtractedMealInfo }

interface ReelDetailPanelProps {
  reel:      ReelWithExtract | null
  saved:     boolean
  onSave:    (reel: ReelWithExtract) => void
  onDelete?: (reel: ReelWithExtract) => void
  onClose:   () => void
}

export default function ReelDetailPanel({ reel, saved, onSave, onDelete, onClose }: ReelDetailPanelProps) {
  // Close on Escape key
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Lock body scroll when open
  useEffect(() => {
    if (reel) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [reel])

  if (!reel) return null

  const { extracted } = reel
  const hasIngredients = extracted?.ingredients && extracted.ingredients.length > 0

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Panel — slides in from right on desktop, bottom on mobile */}
      <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-white shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div className="pr-4 min-w-0">
            <h2 className="font-semibold text-gray-900 text-sm line-clamp-1">
              {reel.extracted?.dishName ?? reel.title}
            </h2>
            {reel.extracted?.dishName && (
              <p className="text-xs text-gray-400 line-clamp-1 mt-0.5">{reel.title}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none flex-shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          {/* YouTube embed */}
          <div className="aspect-video bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${reel.videoId}?autoplay=0&rel=0`}
              title={reel.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
            />
          </div>

          <div className="px-5 py-5 space-y-5">
            {/* Channel */}
            <p className="text-sm text-gray-400">{reel.channelName}</p>

            {/* Stats */}
            {extracted && (
              <div className="grid grid-cols-3 gap-3">
                {[
                  { icon: '🕐', label: 'Prep time', value: extracted.prepTime && extracted.prepTime !== 'null' ? extracted.prepTime : '—' },
                  { icon: '🔥', label: 'Calories',  value: extracted.calories ? `${extracted.calories} cal` : '—' },
                  { icon: '👤', label: 'Servings',  value: extracted.servings ? `${extracted.servings}` : '—' },
                ].map(stat => (
                  <div key={stat.label} className="bg-gray-50 rounded-xl p-3 text-center">
                    <div className="text-xl mb-1">{stat.icon}</div>
                    <div className="text-xs text-gray-400">{stat.label}</div>
                    <div className="text-sm font-semibold text-gray-700">{stat.value}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Ingredients */}
            {hasIngredients && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">
                  Ingredients
                  <span className="text-xs font-normal text-gray-400 ml-2">
                    (tap to check off)
                  </span>
                </h3>
                <IngredientsChecklist ingredients={extracted!.ingredients} />
              </div>
            )}

            {!hasIngredients && (
              <p className="text-sm text-gray-400 italic">
                No ingredients found — watch the reel for the full recipe.
              </p>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 border-t flex gap-2">
          <Button variant="outline" className="flex-1 text-sm" asChild>
            <a href={reel.shortsUrl} target="_blank" rel="noopener noreferrer">
              ▶ Watch
            </a>
          </Button>
          {onDelete ? (
            <Button
              className="flex-1 text-sm bg-red-50 hover:bg-red-100 text-red-600 border border-red-200"
              variant="outline"
              onClick={() => { onDelete(reel); onClose() }}
            >
              🗑 Remove
            </Button>
          ) : (
            <Button
              className={`flex-1 text-sm ${saved ? 'bg-green-500 hover:bg-green-600' : 'bg-orange-500 hover:bg-orange-600'}`}
              onClick={() => onSave(reel)}
            >
              {saved ? '✓ Saved' : '+ Save to Library'}
            </Button>
          )}
        </div>
      </div>
    </>
  )
}
