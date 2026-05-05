'use client'

import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { YouTubeReel } from '@/lib/youtube'
import { ExtractedMealInfo } from '@/lib/extract'

type Reel = YouTubeReel & { extracted?: ExtractedMealInfo }

interface ReelCardProps {
  reel:      Reel
  onSave?:   (reel: Reel) => void
  onDelete?: (reel: Reel) => void
  onExpand?: (reel: Reel) => void
  saved?:    boolean
}

export default function ReelCard({ reel, onSave, onDelete, onExpand, saved = false }: ReelCardProps) {
  const { extracted } = reel
  const hasIngredients = extracted?.ingredients && extracted.ingredients.length > 0
  const preview = hasIngredients ? extracted!.ingredients.slice(0, 3) : []
  const extra   = hasIngredients ? extracted!.ingredients.length - 3 : 0

  return (
    <div
      className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow duration-200 cursor-pointer group"
      onClick={() => onExpand?.(reel)}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-gray-100 overflow-hidden">
        {reel.thumbnail ? (
          <Image
            src={reel.thumbnail}
            alt={extracted?.dishName ?? reel.title}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-4xl">🍽️</div>
        )}
        {reel.duration && (
          <span className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-0.5 rounded-md font-mono">
            {reel.duration}
          </span>
        )}
        {/* Delete button — top right, visible on hover */}
        {onDelete && (
          <button
            onClick={e => { e.stopPropagation(); onDelete(reel) }}
            className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity shadow"
            title="Remove from library"
          >
            🗑
          </button>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col gap-3 flex-1">
        {/* Title + channel */}
        <div>
          <h3 className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2">
            {extracted?.dishName ?? reel.title}
          </h3>
          {extracted?.dishName && (
            <p className="text-xs text-gray-300 mt-0.5 line-clamp-1">{reel.title}</p>
          )}
          <p className="text-xs text-gray-400 mt-1">{reel.channelName}</p>
        </div>

        {/* Stats row */}
        {extracted && (
          <div className="flex items-center gap-3 text-xs text-gray-500">
            {extracted.prepTime && extracted.prepTime !== 'null' && (
              <span>🕐 {extracted.prepTime}</span>
            )}
            {extracted.calories && (
              <span>🔥 {extracted.calories} cal</span>
            )}
            {extracted.servings && (
              <span>👤 {extracted.servings} serv</span>
            )}
          </div>
        )}

        {/* Ingredients preview */}
        {hasIngredients && (
          <div className="flex flex-wrap gap-1">
            {preview.map((ing, i) => (
              <span
                key={i}
                className="text-xs bg-orange-50 text-orange-600 px-2 py-0.5 rounded-full border border-orange-100"
              >
                {ing.length > 20 ? ing.slice(0, 18) + '…' : ing}
              </span>
            ))}
            {extra > 0 && (
              <span className="text-xs text-gray-400 px-1 py-0.5">
                +{extra} more
              </span>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 mt-auto pt-2" onClick={e => e.stopPropagation()}>
          <Button size="sm" variant="outline" className="flex-1 text-xs" asChild>
            <a href={reel.shortsUrl} target="_blank" rel="noopener noreferrer">
              ▶ Watch
            </a>
          </Button>
          {onDelete ? (
            <Button
              size="sm"
              className="flex-1 text-xs bg-red-50 hover:bg-red-100 text-red-600 border border-red-200"
              variant="outline"
              onClick={() => onDelete(reel)}
            >
              🗑 Remove
            </Button>
          ) : (
            <Button
              size="sm"
              className={`flex-1 text-xs ${saved ? 'bg-green-500 hover:bg-green-600' : 'bg-orange-500 hover:bg-orange-600'}`}
              onClick={() => onSave?.(reel)}
            >
              {saved ? '✓ Saved' : '+ Save'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
