/**
 * Pochettes des albums, chargées depuis Cover Art Archive (archive.org) à partir de l'identifiant
 * MusicBrainz. Si une pochette manque, le visuel généré reste affiché.
 */

export const COVER_HOST = "coverartarchive.org";
export const coverUrl = (mbid: string) => `https://${COVER_HOST}/release-group/${mbid}/front-250`;
