/** "spotify:track:ID" → "https://open.spotify.com/track/ID" (null si pas d'URI). */
export function spotifyUrl(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const m = /^spotify:(track|episode|album|artist|show):([A-Za-z0-9]+)$/.exec(uri);
  return m ? `https://open.spotify.com/${m[1]}/${m[2]}` : null;
}
