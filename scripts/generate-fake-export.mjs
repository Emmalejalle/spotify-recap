// Génère un faux export Extended (données fictives) pour tester l'appli à grande échelle.
// Usage : node scripts/generate-fake-export.mjs [nbEcoutes=200000] [sortie=fake_spotify_data.zip] [graine=42]
// Deux graines différentes donnent deux « personnes » aux goûts en partie communs.
import JSZip from "jszip";
import { writeFileSync } from "node:fs";

const N = Number(process.argv[2] ?? 200_000);
const OUT = process.argv[3] ?? "fake_spotify_data.zip";

let seed = Number(process.argv[4] ?? 42) >>> 0;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (a) => a[Math.floor(rnd() ** 2 * a.length)];

const SYL = ["lu", "na", "vo", "ri", "sa", "mé", "to", "ka", "zé", "po", "li", "do", "ra", "fé", "nu"];
const word = () => Array.from({ length: 2 + Math.floor(rnd() * 2) }, () => pick(SYL)).join("");
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const artists = Array.from({ length: 1500 }, () => cap(word()) + (rnd() < 0.4 ? " " + cap(word()) : ""));
const tracks = [];
for (let a = 0; a < artists.length; a++) {
  const nAlb = 1 + Math.floor(rnd() * 3);
  for (let b = 0; b < nAlb; b++) {
    const album = cap(word()) + " " + word();
    for (let t = 0; t < 4 + Math.floor(rnd() * 8); t++) {
      tracks.push({ name: cap(word()) + (rnd() < 0.3 ? " " + word() : ""), artist: artists[a], album, id: String(tracks.length).padStart(22, "0") });
    }
  }
}
const shows = ["Le Podcast Imaginaire", "Ondes Fictives", "Histoires Inventées"];
const PLATFORMS = ["iOS 17.1 (iPhone15,2)", "OS X 14.2.1 [arm 2]", "Windows 10 (10.0.19045; x64)", "web_player linux;firefox", "Partner sonos_fictif", "Partner android_tv Fictif", "Android OS 14 API 34 (Fictif)"];
const REASONS_START = ["clickrow", "trackdone", "fwdbtn", "appload", "playbtn", "backbtn"];
const REASONS_END = ["trackdone", "trackdone", "trackdone", "fwdbtn", "fwdbtn", "endplay", "logout"];

const start = Date.UTC(2016, 0, 1);
const end = Date.UTC(2026, 10, 1);
const step = (end - start) / N;
const records = [];
for (let i = 0; i < N; i++) {
  const ts = new Date(start + i * step + rnd() * step).toISOString().replace(/\.\d+Z$/, "Z");
  const isEp = rnd() < 0.03;
  const endR = pick(REASONS_END);
  const ms = endR === "fwdbtn" ? Math.floor(rnd() * 40_000) : 60_000 + Math.floor(rnd() * 200_000);
  const t = pick(tracks);
  const ep = `Épisode ${Math.floor(rnd() * 200)}`;
  records.push({
    ts, username: "fictif", platform: pick(PLATFORMS), ms_played: ms, conn_country: rnd() < 0.9 ? "FR" : pick(["BE", "ES", "IT", "ZZ"]),
    ip_addr: "192.0.2." + Math.floor(rnd() * 255),
    master_metadata_track_name: isEp ? null : t.name, master_metadata_album_artist_name: isEp ? null : t.artist,
    master_metadata_album_album_name: isEp ? null : t.album, spotify_track_uri: isEp ? null : "spotify:track:" + t.id,
    episode_name: isEp ? ep : null, episode_show_name: isEp ? pick(shows) : null, spotify_episode_uri: isEp ? "spotify:episode:" + ep : null,
    reason_start: pick(REASONS_START), reason_end: endR, shuffle: rnd() < 0.4, skipped: endR === "fwdbtn",
    offline: rnd() < 0.05, offline_timestamp: null, incognito_mode: rnd() < 0.01,
  });
}

const zip = new JSZip();
const dir = "Spotify Extended Streaming History/";
const PER_FILE = 16_000;
for (let f = 0; f * PER_FILE < N; f++) {
  const chunk = records.slice(f * PER_FILE, (f + 1) * PER_FILE);
  const y0 = chunk[0].ts.slice(0, 4), y1 = chunk.at(-1).ts.slice(0, 4);
  zip.file(`${dir}Streaming_History_Audio_${y0}-${y1}_${f}.json`, JSON.stringify(chunk, null, 2));
}
zip.file(`${dir}ReadMeFirst_ExtendedStreamingHistory.pdf`, "%PDF fictif");
writeFileSync(OUT, await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
console.log(`${OUT} : ${N} écoutes, ${tracks.length} titres, ${artists.length} artistes`);
