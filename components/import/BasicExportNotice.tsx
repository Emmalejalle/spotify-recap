/** Affiché quand seul l'export « Account data » (basique) a été fourni. */
export function BasicExportNotice() {
  return (
    <div className="rounded-panel border border-line bg-card p-5">
      <p className="font-bold">Mode limité : export basique détecté</p>
      <p className="mt-1 text-muted">
        Ce fichier ne couvre que la dernière année et ne contient ni albums, ni appareils, ni raisons de
        lecture. Pour tout ton historique depuis la création de ton compte, demande l’
        <b className="text-text">Extended streaming history</b> : sur spotify.com, Compte › Confidentialité ›
        coche « Extended streaming history » puis « Demander les données ». Spotify l’envoie par e-mail sous
        30 jours maximum.
      </p>
    </div>
  );
}
