export const PLATFORM_GROUPS = [
  "iPhone",
  "Mac",
  "Windows",
  "Android",
  "Web",
  "Enceinte",
  "TV",
  "Autre",
] as const;

export type PlatformGroup = (typeof PLATFORM_GROUPS)[number];

const OTHER = PLATFORM_GROUPS.indexOf("Autre");

// L'ordre compte : la première règle qui correspond gagne
// (« web_player linux » est du Web, pas « Autre »).
const RULES: [RegExp, PlatformGroup][] = [
  [/web[ _]?player|^web(?!os)|browser/i, "Web"],
  [/ipad|watch|\bcar\b|carplay|android_auto|linux/i, "Autre"],
  [/\btv\b|_tv|tv_|tvos|apple ?tv|roku|fire ?tv|smart ?tv|playstation|xbox|bravia|tizen|webos/i, "TV"],
  [/sonos|echo|alexa|amazon_salmon|google_home|home ?pod|bose|speaker|denon|yamaha|bluesound|marantz|harman|jbl|bang|cast_audio|chromecast_audio|\bcast\b/i, "Enceinte"],
  [/iphone|\bios\b|^ios/i, "iPhone"],
  [/os x|osx|macos|\bmac\b|macintosh/i, "Mac"],
  [/windows/i, "Windows"],
  [/android/i, "Android"],
];

/** Regroupe la chaîne brute `platform` de Spotify. Renvoie l'index dans PLATFORM_GROUPS. */
export function platformGroup(raw: string | null | undefined): number {
  if (!raw) return OTHER;
  for (const [re, group] of RULES) {
    if (re.test(raw)) return PLATFORM_GROUPS.indexOf(group);
  }
  return OTHER;
}
