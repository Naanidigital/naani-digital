// Single source of truth for all project pages used by Footer & Projects hub.
import { PROJECT_PUBLICATION_GATES } from "../config/projectGates";

export interface ProjectListItem {
  name: string;
  slug: string; // path
  location: string;
}

export const ALL_PROJECTS: ProjectListItem[] = [
  { name: "Tridasa Rise", slug: "/projects/tridasa-rise", location: "Nallagandla" },
  { name: "Man Airport Residency", slug: "/projects/man-airport-residency-4bhk-villas-near-me-tukkuguda-hyderabad", location: "Tukkuguda" },
  { name: "Brigade Gateway Neopolis", slug: "/projects/brigade-gateway-neopolis-kokapet-hyderabad", location: "Kokapet" },
  { name: "The Cascades Neopolis", slug: "/projects/the-cascades-neopolis", location: "Kokapet" },
  { name: "Rise With 9", slug: "/projects/rise-with-9", location: "Kokapet" },
  { name: "LINQ by Raghava", slug: "/projects/linq-by-raghava", location: "Kokapet" },
  { name: "Prestige Golden Grove", slug: "/projects/prestige-golden-grove-hyderabad", location: "Kollur" },
  { name: "Jaycon Gateway Tirupati", slug: "/projects/jaycon-gateway-tirupati", location: "Tirupati" },
  { name: "Aspire Spaces Aarna", slug: "/projects/aspire-spaces-a3-bachupally", location: "Mallampet" },
  { name: "Sri Soho Interiors", slug: "/projects/sri-soho-interiors-designers-hyderabad", location: "Hyderabad" },
  { name: "Team4 Aria Miyapur", slug: "/projects/team4-aria-miyapur-luxury-apartments-hyderabad", location: "Miyapur" },
  { name: "Rajapushpa Sierra", slug: "/projects/rajapushpa-sierra-tellapur-hyderabad", location: "Tellapur" },
  { name: "Candeur Eternia", slug: "/projects/candeur-eternia-bachupally-hyderabad", location: "Bachupally" },
  { name: "Godrej Brooklyn Avenue", slug: "/projects/godrej-kukatpally-hyderabad", location: "Kukatpally" },
  { name: "Godrej Regal Pavilion", slug: "/projects/godrej-regal-pavilion-rajendra-nagar-hyderabad", location: "Rajendra Nagar" },
  { name: "Godrej Epoque", slug: "/projects/godrej-epoque-neopolis-kokapet", location: "Kokapet" },
  { name: "Raghava Halo", slug: "/projects/raghava-halo-kondapur-hyderabad", location: "Kondapur" },
  { name: "Aritha GBR Dhanwin Towers", slug: "/projects/aritha-gbr-dhanwin-towers-bowrampet-hyderabad", location: "Bowrampet" },
  { name: "Sanvi's Kowsalya Vasudha", slug: "/projects/sanvis-kowsalya-vasudha-mallampet", location: "Mallampet" },
  { name: "Sanvi Kowsalya Manidweepa Shikaram", slug: "/projects/sanvi-kowsalya-manidweepa-shikaram-bachupally", location: "Bachupally" },
  { name: "Neo Towers", slug: "/projects/neo-towers-neopolis-kokapet", location: "Kokapet" },
  { name: "Trump Towers Hyderabad", slug: "/projects/trump-towers-hyderabad-kokapet", location: "Kokapet" },
  { name: "Sanvi Kowsalya Avani", slug: "/projects/sanvi-kowsalya-avani-kristareddypet", location: "Kristareddypet" },
  { name: "Canny Aravindam", slug: "/projects/canny-aravindam", location: "Bowrampet" },
  { name: "Candeur Arbora", slug: "/projects/candeur-arbora", location: "Kukatpally" },
  { name: "Aparna Serenity", slug: "/projects/aparna-serenity", location: "Kompally" },
  { name: "Cybercity Stone Ridge", slug: "/projects/cybercity-stone-ridge", location: "Moosapet" },
  { name: "Vasavi Atlantis", slug: "/projects/vasavi-atlantis", location: "Narsingi" },
  { name: "Pavani Starlit", slug: "/projects/pavani-starlit-miyapur", location: "Miyapur" },
  { name: "Pavani Felicity", slug: "/projects/pavani-felicity-nizampet", location: "Nizampet" },
  { name: "Sunyuga Vantara", slug: "/projects/sunyuga-vantara", location: "Kompally" },
  ...(PROJECT_PUBLICATION_GATES.brigadeKompally
    ? [{ name: "Brigade Kompally", slug: "/projects/brigade-kompally", location: "Kompally" }]
    : []),
  ...(PROJECT_PUBLICATION_GATES.casagrandEvon
    ? [{ name: "Casagrand Evon", slug: "/projects/casagrand-evon-kompally", location: "Kompally" }]
    : []),
  ...(PROJECT_PUBLICATION_GATES.prestigeKompally
    ? [{ name: "Prestige Kompally", slug: "/projects/prestige-kompally", location: "Kompally" }]
    : []),
];
