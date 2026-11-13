/** Public profile URL. Only a link — the app never fetches anything from Instagram. */
export function instagramProfileUrl(username: string): string {
  return `https://www.instagram.com/${encodeURIComponent(username)}/`
}
