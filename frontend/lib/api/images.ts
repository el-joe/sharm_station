/**
 * The seeded API returns placeholder paths such as "/images/placeholders/trip-1.jpg"
 * that do not exist in this app. Until real media is uploaded, every API image
 * path is resolved here to one of the photos in /public/images, chosen by the
 * product slug/type, so pages never show a broken image. Absolute URLs (real
 * uploads served by the API) are passed through untouched.
 */
import { PUBLIC_API_URL } from "../site";

const IMG = {
  cairo: "/images/cairo.webp",
  luxor: "/images/luxor.webp",
  aswan: "/images/aswan.webp",
  sharm: "/images/sharm.webp",
  hurghada: "/images/hurghada.webp",
  alexandria: "/images/alexandria.webp",
  nile: "/images/nile-cruise.webp",
  nileDeck: "/images/nile-deck.webp",
  nileCabin: "/images/nile-cabin.webp",
  balloons: "/images/balloons.webp",
  roomDeluxe: "/images/room-deluxe.webp",
  roomFamily: "/images/room-family.webp",
  airport: "/images/airport.webp",
  buggy: "/images/trips/desert-buggy.webp",
  wadi: "/images/trips/wadi-el-gamal.webp",
  felucca: "/images/trips/felucca.webp",
  giftun: "/images/trips/giftun-island.webp",
} as const;

const API_ORIGIN = (() => {
  try {
    return new URL(PUBLIC_API_URL).origin;
  } catch {
    return "";
  }
})();

const isPlaceholder = (path: string) => path.includes("/placeholders/");

/** Real uploaded media: absolute URLs or API-relative storage paths. */
function passthrough(path: string | null | undefined): string | null {
  if (!path || isPlaceholder(path)) return null;
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith("/storage/")) return `${API_ORIGIN}${path}`;
  return null;
}

/** Absolute URL of a file uploaded in the admin (e.g. a catalogue PDF), or null. */
export function storageUrl(path: string | null | undefined): string | null {
  return passthrough(path);
}

/** Keyword -> photo pool, first match wins. */
const RULES: [RegExp, string[]][] = [
  [/nile-sun|cruise/, [IMG.nile, IMG.nileDeck, IMG.nileCabin, IMG.luxor, IMG.aswan]],
  [/felucca/, [IMG.felucca, IMG.aswan, IMG.nile]],
  [/aswan|philae|abu-simbel/, [IMG.aswan, IMG.nile, IMG.luxor]],
  [/balloon/, [IMG.balloons, IMG.luxor]],
  [/valley-of-the-kings/, [IMG.balloons, IMG.luxor, IMG.nile]],
  [/classic-egypt/, ["/images/offers/sphinx.webp", IMG.cairo, IMG.luxor, IMG.aswan]],
  [/luxor|valley|karnak|east-west/, [IMG.luxor, IMG.balloons, IMG.nile]],
  [/pyramid|giza|cairo|museum/, [IMG.cairo, IMG.luxor, IMG.alexandria]],
  [/snorkel|ras-mohammed|reef|diving/, [IMG.sharm, IMG.hurghada]],
  [/wadi|gamal|marsa/, [IMG.wadi, IMG.giftun, IMG.sharm]],
  [/buggy|quad|safari|desert/, [IMG.buggy, IMG.wadi, IMG.sharm]],
  [/giftun|island|hurghada|boat/, [IMG.giftun, IMG.hurghada, IMG.sharm]],
  [/alexandria/, [IMG.alexandria]],
  [/sharm/, [IMG.sharm, IMG.hurghada]],
  [/classic-egypt|package/, [IMG.cairo, IMG.luxor, IMG.aswan, IMG.nile]],
];

function pool(key: string): string[] {
  const k = key.toLowerCase();
  return RULES.find(([re]) => re.test(k))?.[1] ?? [IMG.cairo, IMG.luxor, IMG.sharm];
}

/** Admin-managed home content: uploads from the API, or seeded photos shipped in this app's /public/images. */
export function contentImage(path: string | null | undefined): string | null {
  return passthrough(path) ?? (path?.startsWith("/images/") && !isPlaceholder(path) ? path : null);
}

/** Trip / Nile / package images; `index` rotates through the pool for galleries. */
export function tripImage(path: string | null | undefined, slug: string, index = 0): string {
  return passthrough(path) ?? pool(slug)[index % pool(slug).length];
}

export function destinationImage(path: string | null | undefined, slug: string): string {
  const direct = passthrough(path);
  if (direct) return direct;
  const map: Record<string, string> = {
    cairo: IMG.cairo,
    luxor: IMG.luxor,
    aswan: IMG.aswan,
    "sharm-el-sheikh": IMG.sharm,
    hurghada: IMG.hurghada,
    "marsa-alam": "/images/marsa-alam.webp",
    alexandria: IMG.alexandria,
  };
  return map[slug] ?? pool(slug)[0];
}

/** Room type or name -> photo (English and Italian names); the first match wins. */
const ROOM_PHOTOS: [RegExp, string][] = [
  [/nile|nilo/i, "/images/rooms/nile-view.webp"],
  [/garden|giardino/i, "/images/rooms/garden-view.webp"],
  [/\bsea\b|\bmare\b/i, "/images/rooms/sea-view.webp"],
  [/triple|tripla/i, "/images/rooms/triple.webp"],
  [/twin|letti singoli/i, "/images/rooms/twin.webp"],
  [/single|singola/i, "/images/rooms/single.webp"],
];

export function roomImage(path: string | null | undefined, roomType: string, index = 0): string {
  const direct = passthrough(path);
  if (direct) return direct;
  const named = ROOM_PHOTOS.find(([re]) => re.test(roomType));
  if (named && index === 0) return named[1];
  const family = /family|triple|suite/.test(roomType);
  const list = family ? [IMG.roomFamily, IMG.roomDeluxe] : [IMG.roomDeluxe, IMG.roomFamily];
  return list[index % list.length];
}

const RESORTS = ["/images/stays/resort-1.webp", "/images/stays/resort-2.webp", "/images/stays/resort-3.webp"];

const STOCK_BANNERS: Record<string, string> = { "sharm-el-sheikh": "/images/stays/banner-sharm-el-sheikh.webp" };

/** Banner of the Accommodation page: the admin's banner, a stock wide banner, the destination photo, then a generic one. */
export function destinationBanner(banner: string | null | undefined, slug?: string, image?: string | null): string {
  return passthrough(banner) ?? (slug && STOCK_BANNERS[slug]) ?? passthrough(image) ?? "/images/stays/banner-default.webp";
}

export function buildingImage(path: string | null | undefined, slug: string, destinationSlug?: string): string {
  const direct = passthrough(path);
  if (direct) return direct;
  if (/nile/.test(slug)) return "/images/stays/hotel-nile-view.webp";
  // Red Sea hotels without photos get one of the resort shots, the same one for a given property.
  if (destinationSlug === "sharm-el-sheikh" || destinationSlug === "hurghada" || destinationSlug === "marsa-alam") return RESORTS[[...slug].reduce((n, c) => n + c.charCodeAt(0), 0) % RESORTS.length];
  return destinationImage(null, destinationSlug ?? slug);
}

export function addonImage(path: string | null | undefined, name: string, fallbackSlug: string): string {
  const direct = passthrough(path);
  if (direct) return direct;
  const n = name.toLowerCase();
  if (/balloon|mongolfiera/.test(n)) return IMG.balloons;
  if (/lunch|dinner|meal|pranzo|cena|pasto/.test(n)) return "/images/addons/lunch.webp";
  if (/guide|guida/.test(n)) return "/images/addons/guide.webp";
  if (/gopro|action cam/.test(n)) return "/images/addons/action-camera.webp";
  if (/photo|foto/.test(n)) return "/images/addons/photographer.webp";
  if (/marine|marino|snorkel|diving|immersion/.test(n)) return "/images/addons/diving-gear.webp";
  return tripImage(null, fallbackSlug);
}

/** Transfer vehicle photo: real uploads pass through; seeded placeholders use the airport arrivals photo. */
export function vehicleImage(path: string | null | undefined): string {
  return passthrough(path) ?? IMG.airport;
}
