import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { YouTubeReel } from '@/lib/youtube'
import { ExtractedMealInfo } from '@/lib/extract'

type ReelWithExtract = YouTubeReel & { extracted?: ExtractedMealInfo }

const MAX_GUEST_YOUTUBE = 10
const MAX_GUEST_INSTAGRAM = Infinity

interface GuestStore {
  reels:     ReelWithExtract[]
  saveReel:  (reel: ReelWithExtract) => boolean  // returns false if limit reached
  removeReel:(videoId: string) => void
  hasReel:   (videoId: string) => boolean
  clearReels:() => void
}

export const useGuestStore = create<GuestStore>()(
  persist(
    (set, get) => ({
      reels: [],

      saveReel: (reel) => {
        const { reels } = get()
        if (reels.some(r => r.videoId === reel.videoId)) return true
        const isInstagram = reel.platform === 'instagram'
        const limit = isInstagram ? MAX_GUEST_INSTAGRAM : MAX_GUEST_YOUTUBE
        const sameTypeCount = reels.filter(r => r.platform === reel.platform).length
        if (sameTypeCount >= limit) return false
        set({ reels: [reel, ...reels] })
        return true
      },

      removeReel: (videoId) =>
        set(state => ({ reels: state.reels.filter(r => r.videoId !== videoId) })),

      hasReel: (videoId) => get().reels.some(r => r.videoId === videoId),

      clearReels: () => set({ reels: [] }),
    }),
    { name: 'quickmeals-guest-reels' }
  )
)
