export async function searchBackgroundImage(query: string): Promise<{ url: string } | null> {
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=portrait`,
    {
      headers: {
        Authorization: process.env.PEXELS_API_KEY!,
      },
    }
  )

  if (!res.ok) return null

  const data = await res.json()

  if (!data.photos?.length) return null

  const photo = data.photos[0]
  const url = photo.src?.portrait || photo.src?.large || photo.src?.medium

  if (!url) return null

  return { url }
}
