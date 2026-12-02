# Spotify Recap

Un tableau de bord complet de ton historique d’écoute Spotify, façon « Wrapped », mais sur **toutes** tes années et pour n’importe quelle période.

Tu déposes l’export de tes données Spotify, l’appli calcule tout **dans ton navigateur** : rien n’est envoyé nulle part.

> Projet open source **non affilié à Spotify**. « Spotify » est une marque de Spotify AB.

## Ce que fait l’appli

- **Récap** de la période choisie (tout l’historique, une année ou un mois) : temps d’écoute, nombre d’écoutes, titres et artistes différents, découvertes, moyenne par jour, jour record, titre écouté en boucle. Graphiques par année et par mois, calendrier jour par jour, tops artistes / titres / albums.
- **Tops** titres, artistes et albums, triés par nombre d’écoutes ou par temps d’écoute.
- **Pages détail** artiste, titre et album : première et dernière écoute, record en un jour, historique mois par mois, lien « Ouvrir dans Spotify ».
- **Historique** complet, groupé par jour, avec filtre texte et filtres « ≥ 30 s » / « titres passés ».
- **Page jour** : tout ce que tu as écouté un jour donné, heure par heure.
- **Habitudes** : heatmap jour × heure, heure et jour préférés, plus longue série de jours, titres passés, lecture aléatoire, hors ligne, appareils, pays, raisons de début et de fin de lecture.
- **Années & évolution** : une carte par année, ton n°1 de chaque mois, tes artistes « fidèles ».
- **Podcasts** et **recherche globale**.
- **Badges** : 14 badges à trois paliers (bronze, argent, or), datés du jour où tu les as débloqués.
- **Cartes (TCG)** : collectionne des cartes d’albums en ouvrant des boosters (5 de bienvenue, 1 par palier de badge, 1 par jour, aucun achat possible). Ouverture animée (le paquet se déchire, les cartes se retournent), rareté par tirage (probabilités affichées), vraies pochettes d’albums, variante rare « Vécu » avec tes propres chiffres, qui sort de temps en temps (15 %) sur les albums de ton historique, doublons transformés en fragments pour fabriquer la carte de ton choix. **Séries** à compléter (discographie d’un artiste, incontournables d’une décennie, ta bande-son) contre des boosters, et **échanges** : offre des cartes ou propose un échange à un ami par lien.
- **Comparaison entre amis** : partage ta « carte de stats » par lien ou par fichier ; tes amis l’ouvrent dans leur propre Recap pour voir votre compatibilité, qui écoute le plus vos artistes communs, ce que vous pourriez vous faire découvrir, et des classements de groupe.

La période choisie est gardée dans l’URL, après le `#` : tu peux mettre une page en favori ou revenir en arrière. Un lien partagé ne contient aucune donnée d’écoute, seulement des numéros qui n’ont de sens qu’avec ton propre export.

## Récupérer ton export Spotify

1. Connecte-toi sur [spotify.com](https://www.spotify.com/account/privacy/) et ouvre **Compte › Confidentialité** (« Données personnelles »).
2. Coche **Extended streaming history** puis clique sur **Demander les données**.
3. Confirme la demande depuis l’e-mail que Spotify t’envoie.
4. Attends l’e-mail « tes données sont prêtes » : **jusqu’à 30 jours** (souvent quelques jours).
5. Télécharge **`my_spotify_data.zip`** et dépose-le tel quel dans l’appli, sans le décompresser.

Tu peux aussi déposer directement les fichiers `Streaming_History_Audio_*.json` (et `Streaming_History_Video_*.json`) qu’il contient.

**Export « Account data » simple** : les fichiers `StreamingHistory_music_*.json` / `StreamingHistory_podcast_*.json` sont acceptés, en mode limité. Ils ne couvrent que la dernière année et ne contiennent ni albums, ni appareils, ni raisons de lecture.

## Confidentialité

- **Tout est calculé dans ton navigateur.** L’appli est un site 100 % statique : il n’y a pas de serveur qui pourrait recevoir tes données.
- **Aucun analytics**, aucun cookie de suivi, aucun appel à l’API Spotify, aucune police ou ressource chargée depuis un autre site. Seule exception : le jeu de cartes affiche les pochettes d’albums depuis [Cover Art Archive](https://coverartarchive.org) (archive.org), qui voit donc ton adresse IP et les albums affichés (rien de ton historique n’est envoyé). Si une pochette manque, un visuel est généré dans ton navigateur.
- **Les adresses IP** présentes dans l’export ne sont jamais lues : elles sont écartées dès le parsing, avec le nom d’utilisateur. Elles ne sont ni stockées, ni affichées.
- **URL sans données** : la période, le tri, l’artiste ou le titre affiché, le jour et la recherche sont stockés après le `#` de l’URL (`/artiste/#id=12&y=2024`, `/recherche/#q=…`). Le navigateur n’envoie jamais cette partie au serveur : l’hébergeur ne voit que le nom de la page (`/artiste/`), jamais ce que tu consultes ni ce que tu tapes.
- **Carte de stats** : elle ne contient que des totaux, tes tops (artistes, titres, avec leurs écoutes) et, si tu le choisis, tes habitudes, badges et pays. Jamais tes écoutes une par une, leurs dates, ton nom Spotify, tes IP ou tes appareils. Tu l’envoies toi-même ; dans un lien, elle est après le `#` et ne passe donc par aucun serveur. Une carte reçue est vérifiée avant d’être utilisée.
- **Cadeaux de cartes** : un lien d’échange contient seulement les cartes offertes (identifiants d’albums et raretés), l’album demandé et le pseudo que tu choisis, après le `#`. Sans serveur, un lien ne s’ajoute qu’une fois à une même collection, mais rien n’empêche de l’envoyer à plusieurs personnes : c’est un jeu entre amis.
- **Stockage local** : une version compacte des écoutes est gardée dans l’IndexedDB de ton navigateur, pour ne pas avoir à redéposer le fichier à chaque visite. Le bouton **« Supprimer mes données »** l’efface.

## Règles de calcul

| Notion | Règle |
| --- | --- |
| Écoute | un stream d’au moins **30 secondes** (règle de Spotify) |
| Temps d’écoute | somme de **tous** les `ms_played`, même les streams courts |
| Titre passé | `reason_end` = `fwdbtn` (bouton « suivant ») |
| Dates | `ts` est en UTC et marque la **fin** de l’écoute ; converti dans le fuseau de ton navigateur |
| Découverte | titre ou artiste dont la **première écoute** (≥ 30 s) tombe dans la période |
| Appareils | regroupés en iPhone, Mac, Windows, Android, Web, Enceinte, TV, Autre |

## Lancer en local

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm run dev          # http://localhost:3000
```

Autres commandes :

```bash
npm test             # tests unitaires (Vitest)
npm run typecheck    # vérification TypeScript
npm run build        # export statique dans out/
npm run preview      # sert out/ localement
npm run fake-data    # génère fake_spotify_data.zip (200 000 écoutes fictives) pour tester
```

`npm run fake-data -- 50000 mon_test.zip 7` choisit le nombre d’écoutes, le fichier de sortie et la graine : deux graines différentes donnent deux « personnes » à comparer.

⚠️ Ne commite jamais de vraies données : le `.gitignore` exclut les `*.zip` et les `Streaming_History*.json` / `StreamingHistory*.json`. Seul le petit jeu **fictif** de `tests/fixtures/` est versionné.

## Catalogue d’albums du TCG

Le fichier `public/catalog/albums.v1.json` (~10 000 albums) est versionné : l’appli le sert tel quel, sans appel externe. Il vient de [ListenBrainz](https://listenbrainz.org) et [MusicBrainz](https://musicbrainz.org) (données **CC0**) : top artistes, puis leurs albums les plus écoutés, sans bootlegs ni compilations. Les genres de MusicBrainz (licence CC BY-NC-SA) ne sont pas utilisés, et les pochettes ne sont pas copiées dans le dépôt : elles sont affichées depuis Cover Art Archive et appartiennent à leurs ayants droit.

Pour le reconstruire, il faut un jeton ListenBrainz (compte gratuit, [paramètres](https://listenbrainz.org/settings/)) dans un fichier `.env.catalog` ignoré par git :

```bash
echo "LISTENBRAINZ_TOKEN=ton-jeton" > .env.catalog
npm run build-catalog   # ~10 min, reprend où il en était grâce au cache .cache/catalog/
```

## Déployer sur Vercel

L’appli est exportée en site statique (`output: "export"`), aucune configuration serveur n’est nécessaire.

1. Pousse le dépôt sur GitHub.
2. Sur [vercel.com](https://vercel.com/new), importe le dépôt : Vercel détecte Next.js automatiquement.
3. Garde les réglages par défaut (`npm run build`) et déploie.

Ou en ligne de commande : `npx vercel` puis `npx vercel --prod`.

Le dossier `out/` peut aussi être servi par n’importe quel hébergeur de fichiers statiques (GitHub Pages, Netlify, un simple serveur web…).

## Sous le capot

- **Next.js** (App Router, export statique) + **TypeScript** + **Tailwind CSS v4**. Toutes les couleurs sont des variables définies via `@theme inline` dans `app/globals.css`.
- **JSZip** dans un **Web Worker** pour décompresser et parser sans bloquer l’interface, **idb-keyval** pour IndexedDB.
- Graphiques en **SVG** maison, sans bibliothèque de charts.
- Les écoutes sont normalisées en **tableaux typés** triés par date (tables d’artistes, d’albums et de titres indexées). Une période se retrouve par dichotomie, chaque agrégation se fait en un seul passage et est mise en cache par période. L’appli reste fluide sur ~200 000 écoutes.

```
app/          pages (accueil, tops, détail, historique, jour, habitudes, années, podcasts, recherche)
components/   interface (layout, graphiques, listes, cartes)
lib/parse/    worker d’import, détection des fichiers, normalisation
lib/stats/    agrégations pures et testées
lib/store/    persistance IndexedDB et contexte React
tests/        tests Vitest + jeu de données fictif
scripts/      générateur de faux export
```

## Licence

[MIT](LICENSE)
