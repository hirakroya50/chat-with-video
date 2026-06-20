export interface ProductAnalysis {
  productName: string
  category: string
  vibe: string
  keywords: string[]
  tagline: string
  description: string
}

export interface VideoAsset {
  url: string
  width: number
  height: number
  duration: number
}

export interface GifAsset {
  url: string
  width: number
  height: number
}

export interface AudioAsset {
  url: string
  duration: number
  title: string
}

export interface VideoConfig {
  background: { url: string }
  gifs: GifAsset[]
  audio: AudioAsset | null
  vibe: string
  text: {
    tagline: string
    productName: string
  }
}
