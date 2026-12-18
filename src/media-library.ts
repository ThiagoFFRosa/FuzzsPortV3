export interface LibraryVideo {
  id: string
  title: string
  description?: string
  path: string
  thumbnail?: string
  category: string
  kind?: 'audio' | 'video'
}

// Register files from public/media/videos using paths that start with /media/videos/.
export const mediaLibrary: readonly LibraryVideo[] = []
