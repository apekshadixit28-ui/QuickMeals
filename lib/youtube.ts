const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3'

export interface YouTubeReel {
  videoId:     string
  platform:    'youtube' | 'instagram'
  title:       string
  description: string
  thumbnail:   string
  channelName: string
  duration:    string
  url:         string
  shortsUrl:   string
}

function parseDuration(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return '0:00'
  const h = parseInt(match[1] ?? '0')
  const m = parseInt(match[2] ?? '0')
  const s = parseInt(match[3] ?? '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export async function searchFoodReels(
  query: string,
  maxResults = 12
): Promise<YouTubeReel[]> {
  const apiKey = process.env.YOUTUBE_API_KEY
  if (!apiKey) throw new Error('YOUTUBE_API_KEY is not set')

  // Step 1: search for short food videos
  const searchParams = new URLSearchParams({
    part: 'snippet',
    q: `${query} food`,
    type: 'video',
    videoDuration: 'short',
    maxResults: String(maxResults),
    relevanceLanguage: 'en',
    key: apiKey,
  })

  const searchRes = await fetch(`${YOUTUBE_API_BASE}/search?${searchParams}`)
  if (!searchRes.ok) {
    const err = await searchRes.json()
    throw new Error(err?.error?.message ?? 'YouTube search failed')
  }

  const searchData = await searchRes.json()
  if (!searchData.items?.length) return []

  const videoIds: string = searchData.items
    .map((i: any) => i.id.videoId)
    .filter(Boolean)
    .join(',')

  // Step 2: get full details (description + duration)
  const detailParams = new URLSearchParams({
    part: 'snippet,contentDetails',
    id: videoIds,
    key: apiKey,
  })

  const detailRes = await fetch(`${YOUTUBE_API_BASE}/videos?${detailParams}`)
  if (!detailRes.ok) {
    const err = await detailRes.json()
    throw new Error(err?.error?.message ?? 'YouTube video details failed')
  }

  const detailData = await detailRes.json()
  if (!detailData.items?.length) return []

  return detailData.items.map((v: any) => ({
    videoId:     v.id,
    platform:    'youtube' as const,
    title:       v.snippet.title,
    description: v.snippet.description ?? '',
    thumbnail:
      v.snippet.thumbnails?.high?.url ??
      v.snippet.thumbnails?.medium?.url ??
      v.snippet.thumbnails?.default?.url ?? '',
    channelName: v.snippet.channelTitle,
    duration:    parseDuration(v.contentDetails.duration),
    url:         `https://www.youtube.com/watch?v=${v.id}`,
    shortsUrl:   `https://www.youtube.com/shorts/${v.id}`,
  }))
}

export async function getVideoById(videoId: string): Promise<YouTubeReel | null> {
  const apiKey = process.env.YOUTUBE_API_KEY
  if (!apiKey) throw new Error('YOUTUBE_API_KEY is not set')

  const params = new URLSearchParams({
    part: 'snippet,contentDetails',
    id: videoId,
    key: apiKey,
  })

  const res = await fetch(`${YOUTUBE_API_BASE}/videos?${params}`)
  if (!res.ok) return null

  const data = await res.json()
  const v = data.items?.[0]
  if (!v) return null

  return {
    videoId:     v.id,
    platform:    'youtube' as const,
    title:       v.snippet.title,
    description: v.snippet.description ?? '',
    thumbnail:
      v.snippet.thumbnails?.high?.url ??
      v.snippet.thumbnails?.medium?.url ??
      v.snippet.thumbnails?.default?.url ?? '',
    channelName: v.snippet.channelTitle,
    duration:    parseDuration(v.contentDetails.duration),
    url:         `https://www.youtube.com/watch?v=${v.id}`,
    shortsUrl:   `https://www.youtube.com/shorts/${v.id}`,
  }
}
