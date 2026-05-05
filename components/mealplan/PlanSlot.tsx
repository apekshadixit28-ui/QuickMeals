'use client'

import Image from 'next/image'
import { PlanReel } from '@/lib/mealplan'

interface PlanSlotProps {
  reel?:    PlanReel
  onSwap?:  () => void
  onClick?: (reel: PlanReel) => void
}

export default function PlanSlot({ reel, onSwap, onClick }: PlanSlotProps) {
  if (!reel) {
    return (
      <div className="rounded-xl border-2 border-dashed border-gray-200 flex items-center justify-center h-24 text-gray-300 text-2xl">
        —
      </div>
    )
  }

  return (
    <div
      className="rounded-xl border border-gray-100 bg-white overflow-hidden cursor-pointer hover:shadow-md transition-shadow group"
      onClick={() => onClick?.(reel)}
    >
      <div className="relative h-16 bg-gray-100">
        {reel.thumbnail ? (
          <Image
            src={reel.thumbnail}
            alt={reel.title}
            fill
            className="object-cover"
            sizes="200px"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-2xl">🍽️</div>
        )}
        {/* Swap button */}
        <button
          className="absolute top-1 right-1 bg-white/80 hover:bg-white text-gray-600 rounded-full w-5 h-5 text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={e => { e.stopPropagation(); onSwap?.() }}
          title="Swap meal"
        >
          🔀
        </button>
      </div>
      <div className="px-2 py-1.5">
        <p className="text-xs font-medium text-gray-800 line-clamp-2 leading-tight">{reel.title}</p>
        <div className="flex items-center gap-1 mt-1 flex-wrap">
          {reel.source === 'saved' && (
            <span className="text-xs bg-orange-100 text-orange-600 px-1.5 rounded-full">★ Saved</span>
          )}
          {reel.prepTime && reel.prepTime !== 'null' && (
            <span className="text-xs text-gray-400">🕐 {reel.prepTime}</span>
          )}
          {reel.calories && (
            <span className="text-xs text-gray-400">🔥 {reel.calories} cal</span>
          )}
        </div>
      </div>
    </div>
  )
}
