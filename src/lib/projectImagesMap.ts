import candeurHero from "@/assets/candeur-eternia/hero.png";
import candeurArboraHero from "@/assets/candeur-arbora/hero-clubhouse.jpg";
import godrejHero from "@/assets/godrej-kukatpally/hero.jpg";
import godrejRegalPavilionHero from "@/assets/godrej-regal-pavilion/hero.jpg";
import godrejEpoqueHero from "@/assets/godrej-epoque/hero.jpg";
import prestigeElevation from "@/assets/prestige/elevation.jpg";
import brigadeElevation from "@/assets/brigade/elevation.png";
import aspireElevation from "@/assets/aspire-a3-elevation.jpg";
import jayconElevation from "@/assets/jaycon/elevation-collage.png";
import manAirportElevation from "@/assets/man-airport/villa-elevation.png";
import team4Hero from "@/assets/team4-aria/hero.png";
import rajapushpaHero from "@/assets/rajapushpa-sierra/hero.webp";
import tridasaBlock from "@/assets/tridasa/block-a-b.png";
import cascadesHero from "@/assets/cascades/the-cascades-neopolis-elevation-hero.jpg";
import riseHero from "@/assets/rise-with-9/rise-with-9-trilight-hero.jpg";
import linqHero from "@/assets/linq-by-raghava/linq-by-raghava-elevation-hero.jpg";
import neoHero from "@/assets/neo-towers/tower.webp";
import trumpHero from "@/assets/trump-towers/hero.jpg";
import cannyHero from "@/assets/canny-aravindam/canny-aravindam-elevation.jpg";
import felicityHero from "@/assets/pavani-felicity/pavani-felicity-elevation-twilight.webp";
import miraiHero from "@/assets/pavani-mirai/pavani-mirai-tower-elevation-sunset.webp";
import cloud33Hero from "@/assets/urbanrise-cloud33/urbanrise-cloud33-elevation-twilight.jpg";
import skyHabitatHero from "@/assets/urbanrise-sky-habitat/urbanrise-skyhabitat-elevation-day.webp";
import vantaraHero from "@/assets/sunyuga-vantara/sunyuga-vantara-aerial-drone-day.jpg";

export const STATIC_PROJECT_IMAGES: Record<string, string> = {
  "prestige-golden-grove-hyderabad": prestigeElevation,
  "prestige-golden-grove": prestigeElevation,
  "brigade-gateway-neopolis-kokapet-hyderabad": brigadeElevation,
  "brigade-gateway-neopolis": brigadeElevation,
  "the-cascades-neopolis": cascadesHero,
  "rise-with-9": riseHero,
  "rise-with-9-neopolis-kokapet": riseHero,
  "linq-by-raghava": linqHero,
  "linq-by-raghava-neopolis": linqHero,
  "neo-towers": neoHero,
  "neo-towers-neopolis-kokapet": neoHero,
  "trump-towers-hyderabad-kokapet": trumpHero,
  "trump-towers-hyderabad": trumpHero,
  "candeur-eternia-bachupally-hyderabad": candeurHero,
  "candeur-eternia": candeurHero,
  "candeur-arbora": candeurArboraHero,
  "candeur-arbora-kukatpally": candeurArboraHero,
  "candeur-arbora-hyderabad": candeurArboraHero,
  "godrej-kukatpally-hyderabad": godrejHero,
  "godrej-kukatpally": godrejHero,
  "godrej-regal-pavilion-rajendra-nagar-hyderabad": godrejRegalPavilionHero,
  "godrej-regal-pavilion": godrejRegalPavilionHero,
  "godrej-regal-pavilion-hyderabad": godrejRegalPavilionHero,
  "godrej-epoque-neopolis-kokapet": godrejEpoqueHero,
  "godrej-epoque": godrejEpoqueHero,
  "godrej-epoque-kokapet": godrejEpoqueHero,
  "godrej-epoque-kokapet-hyderabad": godrejEpoqueHero,
  "aspire-spaces-a3-bachupally": aspireElevation,
  "aspire-spaces-a3": aspireElevation,
  "jaycon-gateway-tirupati": jayconElevation,
  "jaycon-gateway": jayconElevation,
  "man-airport-residency-4bhk-villas-near-me-tukkuguda-hyderabad": manAirportElevation,
  "man-airport-residency": manAirportElevation,
  "team4-aria-miyapur-luxury-apartments-hyderabad": team4Hero,
  "team4-aria": team4Hero,
  "rajapushpa-sierra-tellapur-hyderabad": rajapushpaHero,
  "rajapushpa-sierra": rajapushpaHero,
  "tridasa-rise": tridasaBlock,
  "sri-soho-interiors-designers-hyderabad": "/og/sri-soho-interiors.png",
  "canny-aravindam": cannyHero,
  "pavani-starlit-miyapur": "/og-pavani-starlit.jpg",
  "pavani-starlit": "/og-pavani-starlit.jpg",
  "pavani-felicity-nizampet": felicityHero,
  "pavani-felicity": felicityHero,
  "pavani-mirai-financial-district": miraiHero,
  "pavani-mirai": miraiHero,
  "urbanrise-on-cloud-33-bachupally": cloud33Hero,
  "urbanrise-on-cloud-33": cloud33Hero,
  "urbanrise-sky-habitat-miyapur": skyHabitatHero,
  "urbanrise-sky-habitat": skyHabitatHero,
  "urbanrise-codename-sky-habitat": skyHabitatHero,
  "sunyuga-vantara": vantaraHero,
  "sunyuga-vantara-kompally": vantaraHero,
  "vantara-kompally": vantaraHero,
};

export const DEFAULT_BUILDING_IMAGES = [
  prestigeElevation,
  brigadeElevation,
  candeurHero,
  godrejHero,
  aspireElevation,
  rajapushpaHero,
  team4Hero,
  tridasaBlock,
  jayconElevation,
  manAirportElevation,
  "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1200",
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200",
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200",
];

export function getMappedProjectImage(slug?: string | null, name?: string | null): string | null {
  if (slug) {
    const s = slug.toLowerCase().trim();
    if (STATIC_PROJECT_IMAGES[s]) return STATIC_PROJECT_IMAGES[s];
    for (const [k, v] of Object.entries(STATIC_PROJECT_IMAGES)) {
      if (s.includes(k) || k.includes(s)) return v;
    }
  }

  if (name) {
    const n = name.toLowerCase().trim();
    if (n.includes("prestige") || n.includes("golden grove")) return prestigeElevation;
    if (n.includes("brigade") || n.includes("neopolis")) return brigadeElevation;
    if (n.includes("aspire") || n.includes("spaces a3")) return aspireElevation;
    if (n.includes("jaycon") || n.includes("gateway")) return jayconElevation;
    if (n.includes("man airport") || n.includes("tukkuguda")) return manAirportElevation;
    if (n.includes("candeur") && n.includes("arbora")) return candeurArboraHero;
    if (n.includes("arbora")) return candeurArboraHero;
    if (n.includes("candeur") || n.includes("eternia")) return candeurHero;
    if (n.includes("regal") || n.includes("pavilion")) return godrejRegalPavilionHero;
    if (n.includes("epoque")) return godrejEpoqueHero;
    if (n.includes("godrej") || n.includes("kukatpally")) return godrejHero;
    if (n.includes("rajapushpa") || n.includes("sierra")) return rajapushpaHero;
    if (n.includes("team4") || n.includes("aria")) return team4Hero;
    if (n.includes("tridasa") || n.includes("rise")) return tridasaBlock;
    if (n.includes("canny") || n.includes("aravindam")) return cannyHero;
    if (n.includes("felicity")) return felicityHero;
    if (n.includes("starlit")) return "/og-pavani-starlit.jpg";
    if (n.includes("vantara") || n.includes("sunyuga")) return vantaraHero;
  }

  return null;
}
