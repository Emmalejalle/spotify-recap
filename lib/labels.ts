/** Libellés français des valeurs techniques de l'export Spotify. */

const REASON_START: Record<string, string> = {
  trackdone: "Suite du titre précédent",
  fwdbtn: "Bouton suivant",
  backbtn: "Bouton précédent",
  clickrow: "Clic sur le titre",
  playbtn: "Bouton lecture",
  appload: "Ouverture de l’appli",
  remote: "Autre appareil / télécommande",
  trackerror: "Erreur de lecture",
  unknown: "Inconnu",
  "": "Inconnu",
  reconnect: "Reconnexion",
  endplay: "Arrêt de la lecture",
  "switched-to-video": "Passage en vidéo",
  "switched-to-audio": "Passage en audio",
};

const REASON_END: Record<string, string> = {
  trackdone: "Écouté jusqu’au bout",
  fwdbtn: "Passé (bouton suivant)",
  backbtn: "Retour au précédent",
  endplay: "Arrêt de la lecture",
  logout: "Déconnexion",
  "unexpected-exit": "Appli fermée",
  "unexpected-exit-while-paused": "Appli fermée pendant une pause",
  remote: "Autre appareil",
  trackerror: "Erreur",
  clickrow: "Clic sur un autre titre",
  playbtn: "Bouton lecture",
  "switched-to-video": "Passage en vidéo",
  "switched-to-audio": "Passage en audio",
  unknown: "Inconnu",
  "": "Inconnu",
};

export const reasonStartLabel = (r: string): string => REASON_START[r] ?? r;
export const reasonEndLabel = (r: string): string => REASON_END[r] ?? r;

let regionNames: Intl.DisplayNames | null = null;

/** "FR" → "France" (noms fournis par le navigateur, en français). */
export function countryName(code: string): string {
  if (!code) return "Inconnu";
  try {
    regionNames ??= new Intl.DisplayNames(["fr"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}
