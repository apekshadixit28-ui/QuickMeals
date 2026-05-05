import { Skeleton } from '@/components/ui/skeleton'
import ReelCard from './ReelCard'
import { YouTubeReel } from '@/lib/youtube'
import { ExtractedMealInfo } from '@/lib/extract'

type ReelWithExtract = YouTubeReel & { extracted?: ExtractedMealInfo }

interface ReelGridProps {
  reels:     ReelWithExtract[]
  loading:   boolean
  savedIds:  Set<string>
  onSave:    (reel: ReelWithExtract) => void
  onDelete?: (reel: ReelWithExtract) => void
  onExpand:  (reel: ReelWithExtract) => void
}

function CardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
      <Skeleton className="aspect-video w-full" />
      <div className="p-4 flex flex-col gap-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <div className="flex gap-2">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-16" />
        </div>
        <div className="flex gap-1">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-8 flex-1 rounded-md" />
          <Skeleton className="h-8 flex-1 rounded-md" />
        </div>
      </div>
    </div>
  )
}

export default function ReelGrid({ reels, loading, savedIds, onSave, onDelete, onExpand }: ReelGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (!loading && reels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <p className="text-gray-500 text-lg font-medium">No reels found</p>
        <p className="text-gray-400 text-sm mt-1">Try different preferences</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {reels.map(reel => (
        <ReelCard
          key={reel.videoId}
          reel={reel}
          saved={savedIds.has(reel.videoId)}
          onSave={onDelete ? undefined : onSave}
          onDelete={onDelete}
          onExpand={onExpand}
        />
      ))}
    </div>
  )
}
