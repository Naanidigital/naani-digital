import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import LeadCapturePopup from "@/components/LeadCapturePopup";
import ScrollTriggerPopup from "@/components/ScrollTriggerPopup";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Building2,
  Calendar,
  Car,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  Handshake,
  ImagePlus,
  Layers,
  Maximize2,
  MessageCircle,
  Phone,
  Plane,
  Scale,
  ShieldCheck,
  Sparkles,
  Trees,
  Waves,
  X,
} from "lucide-react";

import heroImg from "@/assets/godrej-epoque/hero.jpg";
import arrivalGatewayImg from "@/assets/godrej-epoque/arrival-gateway.jpg";

const PROJECT_NAME = "Godrej Epoque";
const DEVELOPER_NAME = "Godrej Properties Limited";
const LOCATION_ADDRESS =
  "Survey No. 239 & 240, Plot No. 16, Neopolis, Kokapet, Gandipet, Ranga Reddy, Hyderabad, Telangana 500075";
const RERA_NUMBER = "P02400011291";
const HMDA_PERMIT = "2439/HMDA/SWBP/2026";
const PAGE_URL =
  "https://www.naani.in/projects/godrej-epoque-neopolis-kokapet";
const PHONE_NUMBER = "+91 94939 43946";
const PHONE_HREF = "tel:+919493943946";

const DEFAULT_WA_TEXT =
  "Hi Naani team, I'm interested in Godrej Epoque, Neopolis Kokapet. Please share the latest availability, floor plans, and all-inclusive cost sheet.";
const buildWaHref = (customText?: string) =>
  `https://wa.me/919493943946?text=${encodeURIComponent(
    customText || DEFAULT_WA_TEXT
  )}`;

interface ConfigRow {
  id: string;
  configuration: string;
  areaRange: string;
  indicativePrice: string;
  rateNote: string;
  waSuffix: string;
}

const CONFIGURATIONS: ConfigRow[] = [
  {
    id: "3bhk",
    configuration: "3 BHK (Premium / Classic)",
    areaRange: "1,950 – 2,263 sq. ft.",
    indicativePrice: "₹2.99 Cr+ (Official)",
    rateNote:
      "Portal base quotes on 99acres/MagicBricks start ~₹2.55 Cr – ₹2.60 Cr (~₹13,000–₹13,265/sq. ft. + Govt. charges for 1,960 sq. ft.); all-in broker quotes up to ~₹3.30 Cr for 2,200 sq. ft.",
    waSuffix: "Specifically interested in 3 BHK (1,950–2,263 sq. ft.) options.",
  },
  {
    id: "3.5bhk",
    configuration: "3.5 BHK / Large 3 BHK",
    areaRange: "2,487 – 2,704 sq. ft.",
    indicativePrice: "~₹3.60 Cr – ₹3.65 Cr+",
    rateNote:
      "~₹13,333/sq. ft. indicative on MagicBricks for 2,700 sq. ft. configurations.",
    waSuffix:
      "Specifically interested in 3.5 BHK / Large 3 BHK (2,487–2,704 sq. ft.) options.",
  },
  {
    id: "4bhk",
    configuration: "4 BHK (Grand)",
    areaRange: "3,148 – 3,236 sq. ft.",
    indicativePrice: "~₹4.20 Cr – ₹4.35 Cr+",
    rateNote:
      "Higher-tier & base tracker listings up to ₹5.62 Cr – ₹5.78 Cr depending on floor height, view & inclusions.",
    waSuffix: "Specifically interested in 4 BHK Grand (3,148–3,236 sq. ft.) options.",
  },
];

interface PlanTab {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  highlights: string[];
  assetSlot: string;
}

const MASTER_AND_PLAN_TABS: PlanTab[] = [
  {
    id: "master-plan",
    label: "Master Plan",
    title: "Master Site Layout (~5.03 Acres · 20,351.89 sq. m.)",
    subtitle:
      "Art-Deco twin 58-floor residential towers linked by a 20m × 11m concrete-and-glass sky bridge, paired with a separate G+5 Grand Prism Clubhouse and ~75% open space.",
    highlights: [
      "Tower 1: 566 units (392 3 BHK + 174 4 BHK) | Tower 2: 452 units (335 3 BHK + 117 4 BHK)",
      "Total Residences: 1,018 homes across 5B + G + 58 upper floors (58th floor amenities)",
      "1,488 covered car parking spaces (~1.46 per apartment) + vehicle-free podium greens",
    ],
    assetSlot: "src/assets/godrej-epoque/master-plan.jpg",
  },
  {
    id: "3bhk",
    label: "3 BHK",
    title: "3 BHK Premium & Classic Floor Plans (1,950 – 2,263 sq. ft.)",
    subtitle:
      "Expansive 3-bedroom Neopolis layouts officially starting at ₹2.99 Cr+ (indicative portal quotes ~₹2.55 Cr–₹2.60 Cr base for 1,960 sq. ft.; all-in up to ~₹3.30 Cr for 2,200 sq. ft.).",
    highlights: [
      "Area Band: 1,950 – 2,263 sq. ft. (727 units across Towers 1 & 2)",
      "Heavy-duty aluminium double-glazed windows & mosquito mesh tracks",
      "Engineered hardwood frames with 7-ft flush shutters & generous decks",
    ],
    assetSlot: "src/assets/godrej-epoque/floorplan-3bhk.jpg",
  },
  {
    id: "3.5bhk",
    label: "3.5 BHK",
    title: "3.5 BHK / Large 3 BHK Layouts (2,487 – 2,704 sq. ft.)",
    subtitle:
      "Generous multi-functional family residences (~₹3.60 Cr – ₹3.65 Cr+ indicative) with dedicated home office / staff suite zoning.",
    highlights: [
      "Area Band: 2,487 – 2,704 sq. ft.",
      "Indicative Pricing: ~₹3.60 Cr – ₹3.65 Cr+ (~₹13,333/sq. ft. indicative for 2,700 sq. ft.)",
      "Panoramic Neopolis / Kokapet vistas & direct access to the 20m × 11m sky bridge",
    ],
    assetSlot: "src/assets/godrej-epoque/floorplan-3-5bhk.jpg",
  },
  {
    id: "4bhk",
    label: "4 BHK",
    title: "4 BHK Grand Sky Residences (3,148 – 3,236 sq. ft.)",
    subtitle:
      "Flagship 4-bedroom Art-Deco residences (~₹4.20 Cr – ₹4.35 Cr+ indicative; upper-floor trackers up to ₹5.62 Cr – ₹5.78 Cr based on floor, view & inclusions).",
    highlights: [
      "Area Band: 3,148 – 3,236 sq. ft. (291 exclusive 4 BHK units across Towers 1 & 2)",
      "VRV air conditioning provisions (select all-in quotes) & double-glazed acoustics",
      "Dedicated sky-deck living & privileged Grand Prism Clubhouse access",
    ],
    assetSlot: "src/assets/godrej-epoque/floorplan-4bhk.jpg",
  },
];

const GALLERY_PHOTOS = [
  {
    title: "Grand Art-Deco Arrival Porte-Cochère & Towers",
    caption: "Champagne gold architectural detailing, landscaped arrival roundabout & high-rise towers",
    src: arrivalGatewayImg,
    alt: "Godrej Epoque Neopolis Kokapet Art-Deco entrance porte-cochere and twin towers exterior",
  },
  {
    title: "Art-Deco Metallic Gold Crown & Sky Terrace",
    caption: "Illuminated top crown latticework, glass facades & sunset elevation across 58 floors",
    src: heroImg,
    alt: "Godrej Epoque Art-Deco rooftop lattice crown and illuminated facade at sunset",
  },
];

const AMENITY_GROUPS = [
  {
    title: "Grand Prism Clubhouse (~25,000 sq. ft., G+5) & Sky Bridge",
    icon: Sparkles,
    items: [
      "Separate G+5 Grand Prism Clubhouse hosting 55+ lifestyle amenities",
      "Signature 20m × 11m concrete-and-glass sky bridge connecting both towers",
      "Swimming pool & infinity pool deck with relaxation cabanas",
      "Modern fitness studio, yoga & indoor games arena",
      "Mini cinema theatre, grand banquet hall, event spaces & social lounges",
      "58th-floor sky amenities zone overlooking Kokapet & Osman Sagar",
    ],
  },
  {
    title: "Outdoor Grounds & Wellness (~75% Open Space)",
    icon: Trees,
    items: [
      "~75% open landscaped central courtyards & manicured botanical lawns",
      "Dedicated jogging & strolling track encircling the 5.03-acre campus",
      "Multi-purpose sports courts & active recreation zones",
      "Kids' play areas / tot lot & serene outdoor meditation garden",
      "Pedestrian-friendly podium design backed by 1,488 covered car parks",
    ],
  },
  {
    title: "Art-Deco Specifications & Sustainability",
    icon: Layers,
    items: [
      "Heavy-duty aluminium performance-glass sliding windows & balcony doors with double-glazed glass & mosquito mesh tracks",
      "Engineered hardwood internal door frames with 7-ft flush shutters",
      "VRV air conditioning included on select all-in configurations",
      "Rainwater harvesting, Sewage Treatment Plant (STP) & solid waste management",
      "100% power backup, high-speed elevators & 24/7 multi-tier security",
    ],
  },
];

const CONNECTIVITY_GROUPS = [
  {
    title: "Highway, Metro & Airport",
    icon: Plane,
    items: [
      { label: "Nehru ORR Kokapet Exit (Exit 1A / Trumpet)", detail: "~2 mins" },
      { label: "Upcoming Neopolis Metro Station (Phase 2)", detail: "~1.5 km (~5 mins)" },
      { label: "Raidurg Metro Station (Blue Line)", detail: "~7.3 – 9 km" },
      { label: "Lingampalli Railway Station", detail: "~12.5 km (~25 mins)" },
      { label: "Rajiv Gandhi Intl. Airport (via ORR)", detail: "~28 – 32 km (~35 mins)" },
    ],
  },
  {
    title: "IT & Financial Districts",
    icon: Building2,
    items: [
      { label: "Kokapet SEZ", detail: "~5 mins" },
      { label: "Financial District & Nanakramguda IT Zone", detail: "~4 km" },
      { label: "Gachibowli IT Corridor", detail: "~8 km" },
      { label: "HITEC City Cyberabad", detail: "~12 km" },
    ],
  },
  {
    title: "Schools & Multi-Specialty Hospitals",
    icon: GraduationCap,
    items: [
      { label: "Oakridge International School", detail: "~10 mins" },
      { label: "Phoenix Greens & CHIREC Intl. School", detail: "Close proximity" },
      { label: "Viswam Multispecialty Hospital", detail: "~1.2 km" },
      { label: "Continental Hospitals & Star Hospitals", detail: "~3.0 – 3.3 km" },
      { label: "AIG Hospitals, Gachibowli", detail: "~4.5 km" },
    ],
  },
];

const TRUST_PILLARS = [
  {
    icon: Scale,
    title: "Unbiased Neopolis & Kokapet Comparisons",
    desc: "Transparent side-by-side floor plate, density, and price-per-sq.-ft. analysis across Plot 16 and neighboring Neopolis developments.",
  },
  {
    icon: Calendar,
    title: "Guided Site & Experience Visits",
    desc: "Private chauffeur-assisted Kokapet site visits and detailed walkthroughs of 3, 3.5 & 4 BHK spatial configurations.",
  },
  {
    icon: Handshake,
    title: "Inventory & Price Negotiation Support",
    desc: "Access preferred floor stacks, sky-bridge views, and transparent developer-direct pricing breakdowns.",
  },
  {
    icon: FileCheck2,
    title: "TG RERA & HMDA Verification",
    desc: `Independent walkthrough of TG RERA (${RERA_NUMBER}) and HMDA Permit (${HMDA_PERMIT}) records before token booking.`,
  },
  {
    icon: BadgeCheck,
    title: "Home Loan Assistance",
    desc: "Seamless sanction processing with leading public and private housing finance banks for NRI & resident buyers.",
  },
  {
    icon: Award,
    title: "Dedicated After-Sales Support",
    desc: "Zero-brokerage advisory from allotment and AOS registration through construction milestones to July–August 2031 handover.",
  },
];

const FAQS = [
  {
    q: "What is the TG RERA number for Godrej Epoque?",
    a: `Godrej Epoque is registered under Telangana RERA ID ${RERA_NUMBER} with HMDA Permit No. ${HMDA_PERMIT}, located at Survey No. 239 & 240, Plot No. 16, Neopolis, Kokapet.`,
  },
  {
    q: "What is the possession timeline?",
    a: "The possession timeline is July–August 2031; the official website lists July 2031, while the registered RERA completion date is 20 August 2031.",
  },
  {
    q: "What configurations and starting prices are available?",
    a: "Godrej Epoque offers 3 BHK (1,950–2,263 sq. ft., official starting ₹2.99 Cr+ / ~₹2.55 Cr+ portal base), 3.5 BHK / Large 3 BHK (2,487–2,704 sq. ft., ~₹3.60 Cr–₹3.65 Cr+), and 4 BHK Grand residences (3,148–3,236 sq. ft., ~₹4.20 Cr–₹4.35 Cr+, up to ₹5.62–₹5.78 Cr on higher trackers), excluding statutory charges unless specified.",
  },
  {
    q: "How many towers, floors, and units are in the project?",
    a: "The ~5.03-acre development comprises 2 residential towers of 5B + G + 58 upper floors housing 1,018 residences total (Tower 1: 566 units; Tower 2: 452 units), linked by a 20m × 11m sky bridge, plus a separate G+5 Grand Prism Clubhouse (~25,000 sq. ft.) and 1,488 covered car parks.",
  },
  {
    q: "How close is Godrej Epoque to ORR, Financial District, and the Airport?",
    a: "It sits ~2 mins from the Nehru ORR Kokapet Exit (Exit 1A / Neopolis Trumpet Interchange), ~5 mins from Kokapet SEZ, ~4 km from Financial District & Nanakramguda IT Zone, and ~28–32 km (~35 mins via ORR) from RGI Airport.",
  },
];

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "RealEstateListing",
      name: "Godrej Epoque, Neopolis Kokapet",
      url: PAGE_URL,
      image: heroImg,
      datePosted: "2026-10-01",
      description:
        "Art-Deco twin 58-floor residential towers at Plot 16, Neopolis, Kokapet, Hyderabad with a 20m × 11m sky bridge, ~25,000 sq. ft. G+5 Grand Prism Clubhouse, 3, 3.5 & 4 BHK residences, and TG RERA P02400011291.",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Survey No. 239 & 240, Plot No. 16, Neopolis, Kokapet, Gandipet",
        addressLocality: "Hyderabad",
        addressRegion: "Telangana",
        postalCode: "500075",
        addressCountry: "IN",
      },
      offers: {
        "@type": "Offer",
        priceCurrency: "INR",
        price: "29900000",
        url: PAGE_URL,
      },
    },
    {
      "@type": "Residence",
      name: PROJECT_NAME,
      url: PAGE_URL,
      description:
        "New Launch / Under Construction Art-Deco luxury apartments on ~5.03 acres at Neopolis, Kokapet with 1,018 units across 2 × 58-floor towers, ~75% open space, and possession July–August 2031.",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Plot No. 16, Neopolis, Kokapet",
        addressLocality: "Ranga Reddy, Hyderabad",
        addressRegion: "Telangana",
        postalCode: "500075",
        addressCountry: "IN",
      },
      amenityFeature: [
        "Grand Prism Clubhouse (~25,000 sq. ft., Separate G+5 Building)",
        "20m × 11m Concrete-and-Glass Connecting Sky Bridge",
        "Infinity Swimming Pool, Mini Cinema Theatre & Banquet Hall",
        "58th Floor Tower Sky Amenities Deck",
        "1,488 Covered Parking Spaces (~1.46 per residence)",
      ],
    },
    {
      "@type": "Organization",
      name: DEVELOPER_NAME,
      url: "https://www.godrejproperties.com/",
    },
    {
      "@type": "RealEstateAgent",
      name: "Naani Projects",
      telephone: "+91-9493943946",
      url: PAGE_URL,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Hyderabad",
        addressRegion: "Telangana",
        addressCountry: "IN",
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.naani.in/" },
        { "@type": "ListItem", position: 2, name: "Projects", item: "https://www.naani.in/projects" },
        { "@type": "ListItem", position: 3, name: PROJECT_NAME, item: PAGE_URL },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

interface EditorialPlaceholderProps {
  title: string;
  subtitle: string;
  assetHint?: string;
  aspectClass?: string;
  actionLabel?: string;
  onAction: () => void;
}

const EditorialAssetPlaceholder: React.FC<EditorialPlaceholderProps> = ({
  title,
  subtitle,
  assetHint,
  aspectClass = "h-64",
  actionLabel = "Request Official Asset",
  onAction,
}) => (
  <div
    className={`rounded-2xl border border-dashed border-[#D6CFC2] bg-[#FAF8F4] p-6 flex flex-col items-center justify-center text-center gap-3 ${aspectClass}`}
  >
    <div className="w-11 h-11 rounded-full bg-[#C99A3B]/15 border border-[#C99A3B]/35 flex items-center justify-center text-[#8C6418]">
      <ImagePlus className="w-5 h-5" />
    </div>
    <div className="space-y-1 max-w-sm">
      <h4 className="font-serif text-base font-medium text-[#161B26]">{title}</h4>
      <p className="text-xs text-[#4B5563] leading-relaxed">{subtitle}</p>
      {assetHint && (
        <p className="text-[10px] font-mono text-[#6B7280] pt-1">Asset Slot: {assetHint}</p>
      )}
    </div>
    <button
      type="button"
      onClick={onAction}
      className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#161B26] hover:text-white text-[#8C6418] text-xs font-semibold border border-[#E5DFD3] transition-colors shadow-xs"
    >
      <Download className="w-3.5 h-3.5" />
      <span>{actionLabel}</span>
    </button>
  </div>
);

export default function GodrejEpoquePage() {
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupSource, setPopupSource] = useState("General");
  const [copiedRera, setCopiedRera] = useState(false);
  const [activePlanTab, setActivePlanTab] = useState<string>("master-plan");
  const [lightboxData, setLightboxData] = useState<{
    title: string;
    subtitle: string;
    src?: string;
    alt?: string;
  } | null>(null);

  const lightboxRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownOutsideRef = useRef<boolean>(false);

  const openPopup = (src: string) => {
    setPopupSource(src);
    setPopupOpen(true);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  // Usual 8s timed + exit-intent popup + scroll trigger
  useEffect(() => {
    const key = "timed_popup_godrej_epoque";
    if (sessionStorage.getItem(key)) return;
    const t = setTimeout(() => {
      openPopup("Auto Popup – Godrej Epoque");
      sessionStorage.setItem(key, "done");
    }, 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const key = "exit_popup_godrej_epoque";
    if (sessionStorage.getItem(key)) return;
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "done");
        openPopup("Exit Intent – Godrej Epoque");
      }
    };
    document.addEventListener("mouseout", onLeave);
    return () => document.removeEventListener("mouseout", onLeave);
  }, []);

  useEffect(() => {
    const dlg = lightboxRef.current;
    if (!dlg) return;
    if (lightboxData && !dlg.open) {
      dlg.showModal();
    } else if (!lightboxData && dlg.open) {
      dlg.close();
    }
  }, [lightboxData]);

  const handleCopyRera = () => {
    navigator.clipboard.writeText(RERA_NUMBER);
    setCopiedRera(true);
    setTimeout(() => setCopiedRera(false), 2500);
  };

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dlg: HTMLDialogElement) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const activePlan =
    MASTER_AND_PLAN_TABS.find((t) => t.id === activePlanTab) || MASTER_AND_PLAN_TABS[0];

  return (
    <>
      <SEOHead
        title="Godrej Epoque Neopolis Kokapet | Price, Floor Plans, RERA & Brochure | Naani"
        description="Explore Godrej Epoque at Plot 16, Neopolis, Kokapet by Godrej Properties. Art-Deco 58-floor twin towers with sky bridge, 3, 3.5 & 4 BHK residences (₹2.99 Cr+), ~25,000 sq. ft. Grand Prism Clubhouse, possession July–August 2031, TG RERA P02400011291."
        canonicalUrl={PAGE_URL}
        keywords="Godrej Epoque, Godrej Epoque Neopolis Kokapet, Godrej Kokapet Hyderabad, Grand Prism Clubhouse, TG RERA P02400011291, HMDA 2439/HMDA/SWBP/2026, 3 BHK Neopolis, 4 BHK Kokapet"
        ogImage={heroImg}
        structuredData={structuredData}
      />

      {/* Responsive Table & Native Dialog Styles */}
      <style>{`
        .gep-lightbox:modal {
          overscroll-behavior: contain;
        }
        .gep-lightbox::backdrop {
          background: rgba(15, 20, 30, 0.85);
          backdrop-filter: blur(6px);
          overflow: hidden;
          overscroll-behavior: contain;
        }
        .gep-table-wrap {
          overflow-x: auto;
          container-type: inline-size;
        }
        @container (width < 640px) {
          .gep-pricing-table, .gep-pricing-table thead, .gep-pricing-table tbody, .gep-pricing-table tr, .gep-pricing-table th, .gep-pricing-table td {
            display: block;
          }
          .gep-pricing-table thead {
            display: none;
          }
          .gep-pricing-table tr {
            margin-block-end: 0.875rem;
            border: 1px solid #E5DFD3;
            border-radius: 0.875rem;
            padding: 0.875rem 1rem;
            background: #FFFFFF;
          }
          .gep-pricing-table td {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 0.75rem;
            padding-block: 0.45rem;
            border: none;
            text-align: right;
          }
          .gep-pricing-table td::before {
            content: attr(data-label);
            font-size: 0.75rem;
            color: #6B7280;
            font-weight: 500;
            text-align: left;
          }
        }
      `}</style>

      {/* NEW LIGHT-LUXURY EDITORIAL CANVAS (Ivory #FAF8F4 · Charcoal #161B26 · Champagne Gold #8C6418) */}
      <div className="min-h-screen bg-[#FAF8F4] text-[#161B26] font-sans antialiased pt-20 selection:bg-[#C99A3B]/20 selection:text-[#161B26]">
        {/* SLOT 1: FULL-BLEED ART-DECO HERO */}
        <section className="relative">
          <div className="relative min-h-[560px] lg:min-h-[620px] flex items-end overflow-hidden bg-[#141923]">
            <img
              src={heroImg}
              alt="Godrej Epoque Neopolis Kokapet Art-Deco twin high-rise facade with metallic gold detailing"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
              loading="eager"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141923] via-[#141923]/65 to-[#141923]/30" />

            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-12 pb-28 lg:pb-32">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <nav
                  aria-label="Breadcrumb"
                  className="text-xs tracking-wide text-stone-300 flex flex-wrap items-center gap-2"
                >
                  <Link to="/" className="hover:text-white transition-colors">
                    Home
                  </Link>
                  <span className="text-stone-500">/</span>
                  <Link to="/projects" className="hover:text-white transition-colors">
                    Projects
                  </Link>
                  <span className="text-stone-500">/</span>
                  <Link to="/projects-in-kokapet" className="hover:text-white transition-colors">
                    Kokapet
                  </Link>
                  <span className="text-stone-500">/</span>
                  <span className="text-[#E5C67E] font-medium">{PROJECT_NAME}</span>
                </nav>

                <button
                  type="button"
                  onClick={handleCopyRera}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-[#E5C67E] border border-white/20 font-mono text-[11px] transition-colors"
                  title="Copy TG RERA Registration Number"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>TG RERA: {RERA_NUMBER}</span>
                  {copiedRera ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>

              <div className="max-w-3xl space-y-4">
                <p className="text-xs uppercase tracking-[0.2em] text-[#E5C67E] font-semibold">
                  New Launch / Under Construction · {DEVELOPER_NAME} · HMDA {HMDA_PERMIT}
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium text-white tracking-tight leading-[1.08]">
                  {PROJECT_NAME}
                  <span className="block text-2xl sm:text-3xl lg:text-4xl text-[#E5C67E] font-normal mt-1">
                    Neopolis, Kokapet · Plot 16
                  </span>
                </h1>
                <p className="text-sm sm:text-base text-stone-200 font-light leading-relaxed max-w-2xl">
                  <strong className="font-medium text-white">{LOCATION_ADDRESS}</strong> — Art-Deco twin 58-floor towers (~5.03 acres, ~75% open space) linked by a 20m × 11m concrete-and-glass sky bridge, housing 1,018 residences in{" "}
                  <strong className="font-medium text-white">3 BHK, 3.5 BHK &amp; 4 BHK</strong> layouts with the G+5{" "}
                  <strong className="font-medium text-white">Grand Prism Clubhouse</strong>.
                </p>

                <div className="pt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openPopup("Hero – Schedule Site Visit")}
                    className="lead-btn px-6 py-3 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-xs sm:text-sm tracking-wide transition-colors shadow-lg inline-flex items-center gap-2"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Schedule Site Visit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPopup("Hero – Download Brochure & Cost Sheet")}
                    className="lead-btn px-6 py-3 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white font-medium text-xs sm:text-sm tracking-wide transition-colors inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Brochure &amp; Cost Sheet</span>
                  </button>
                  <a
                    href={buildWaHref()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whatsapp-btn inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#1C6E4C] hover:bg-[#16593D] text-white font-medium text-xs sm:text-sm tracking-wide transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Enquiry</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* FLOATING 5-COLUMN ARCHITECTURAL SUMMARY RAIL */}
          <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-8 -mt-14 lg:-mt-16">
            <div className="bg-white border border-[#E5DFD3] rounded-2xl shadow-[0_18px_50px_-15px_rgba(20,25,35,0.12)] grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[#EDE8DD]">
              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Official Starting
                </div>
                <div className="font-serif text-base sm:text-lg lg:text-[18px] xl:text-[19px] text-[#161B26] mt-1 font-medium whitespace-nowrap">
                  ₹2.99 Cr+ – ₹4.35 Cr+
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">3, 3.5 &amp; 4 BHK</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Land &amp; Parking
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  ~5.03 Acres
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">~75% Open · 1,488 Parking</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Towers &amp; Sky Bridge
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  2 Towers · 58F
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">5B+G+58 · 1,018 Units</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Grand Prism Club
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  ~25,000 sq. ft.
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">G+5 Clubhouse · 55+ Amenities</div>
              </div>

              <div className="col-span-2 md:col-span-1 p-5 sm:p-6 flex flex-col justify-between bg-[#FAF8F4] rounded-b-2xl md:rounded-b-none md:rounded-r-2xl">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                    Possession &amp; RERA
                  </div>
                  <div className="text-sm font-semibold text-[#161B26] mt-1">Jul–Aug 2031</div>
                  <div className="text-[11px] font-mono text-[#4B5563] mt-0.5">{RERA_NUMBER}</div>
                </div>
                <button
                  type="button"
                  onClick={() => openPopup("Summary Rail – Get Cost Sheet")}
                  className="mt-3 text-left text-xs font-semibold text-[#8C6418] hover:text-[#161B26] inline-flex items-center gap-1 transition-colors"
                >
                  <span>Get All-Inclusive Cost Sheet</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SLOT 2: PROJECT GALLERY (Art-Deco Elevations, Sky Bridge & Grounds) */}
        <section id="gallery" className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Art-Deco Architecture · Launched October 2026
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                  Project Gallery, Sky Bridge &amp; Arrival Courts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openPopup("Gallery – Download Official Visual Dossier")}
                className="px-5 py-2.5 rounded-full bg-white border border-[#E5DFD3] hover:border-[#C99A3B] text-xs font-semibold text-[#161B26] inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#8C6418]" />
                <span>Request Full Render Dossier</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {GALLERY_PHOTOS.map((item) => (
                <div
                  key={item.title}
                  onClick={() =>
                    setLightboxData({
                      title: item.title,
                      subtitle: item.caption,
                      src: item.src,
                      alt: item.alt,
                    })
                  }
                  className="rounded-2xl overflow-hidden bg-white border border-[#E5DFD3] shadow-xs cursor-pointer group flex flex-col"
                >
                  <div className="relative h-64 overflow-hidden">
                    <img
                      src={item.src}
                      alt={item.alt}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute top-3 right-3 p-2 rounded-full bg-white/90 text-[#161B26] shadow-sm">
                      <Maximize2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="p-4 border-t border-[#EDE8DD]">
                    <div className="font-serif text-base font-medium text-[#161B26]">{item.title}</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">{item.caption}</div>
                  </div>
                </div>
              ))}

              <EditorialAssetPlaceholder
                title="20m × 11m Concrete & Glass Sky Bridge"
                subtitle="Architectural renders connecting Tower 1 (566 units) and Tower 2 (452 units)."
                assetHint="src/assets/godrej-epoque/sky-bridge.jpg"
                aspectClass="min-h-[320px]"
                actionLabel="Request Sky Bridge Visuals"
                onAction={() => openPopup("Gallery – Request Sky Bridge Render")}
              />

              <EditorialAssetPlaceholder
                title="Night Views, Lobby & Courtyards"
                subtitle="Double-height Art-Deco arrival lobby, night lighting & ~75% open landscape courts."
                assetHint="src/assets/godrej-epoque/lobby-night.jpg"
                aspectClass="min-h-[320px]"
                actionLabel="Request Night & Courtyard Views"
                onAction={() => openPopup("Gallery – Request Night & Courtyard Views")}
              />
            </div>

            {/* Verified Tower Unit Mix Breakdown Strip */}
            <div className="rounded-2xl border border-[#E5DFD3] bg-white p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E5DFD3] text-[#8C6418]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider font-semibold text-[#8C6418]">Tower 1 Breakup</div>
                  <div className="font-serif text-lg font-medium text-[#161B26] mt-0.5">566 Residences</div>
                  <div className="text-xs text-[#4B5563]">392 Three BHK + 174 Four BHK · 5B + G + 58 Floors</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E5DFD3] text-[#8C6418]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider font-semibold text-[#8C6418]">Tower 2 Breakup</div>
                  <div className="font-serif text-lg font-medium text-[#161B26] mt-0.5">452 Residences</div>
                  <div className="text-xs text-[#4B5563]">335 Three BHK + 117 Four BHK · 5B + G + 58 Floors</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E5DFD3] text-[#8C6418]">
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider font-semibold text-[#8C6418]">Parking &amp; Approvals</div>
                  <div className="font-serif text-lg font-medium text-[#161B26] mt-0.5">1,488 Covered Bays</div>
                  <div className="text-xs text-[#4B5563]">~1.46 bays/unit · RERA completion 20 Aug 2031</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: CONFIGURATIONS & INDICATIVE PRICING TABLE */}
        <section id="pricing" className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="max-w-3xl space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                1,018 Art-Deco Residences · Price Matrix
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Configurations &amp; Indicative Pricing
              </h2>
              <p className="text-sm text-[#4B5563]">
                Compare super built-up areas and official / portal indicative rates across 3 BHK, 3.5 BHK, and 4 BHK residences at Godrej Epoque, Neopolis.
              </p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="gep-pricing-caption"
              className="gep-table-wrap rounded-2xl border border-[#E5DFD3] bg-[#FAF8F4]/50"
            >
              <table className="gep-pricing-table w-full text-left border-collapse">
                <caption id="gep-pricing-caption" className="sr-only">
                  Godrej Epoque Neopolis Kokapet configurations, area ranges, and indicative pricing
                </caption>
                <thead className="bg-[#F3EFE6] text-[11px] uppercase tracking-[0.14em] text-[#57534E]">
                  <tr>
                    <th className="py-4 px-6 font-semibold">Configuration</th>
                    <th className="py-4 px-6 font-semibold">Area Range</th>
                    <th className="py-4 px-6 font-semibold">Indicative Pricing</th>
                    <th className="py-4 px-6 font-semibold">Market &amp; Portal Notes</th>
                    <th className="py-4 px-6 font-semibold text-right">All-Inclusive Cost Sheet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE8DD] text-sm">
                  {CONFIGURATIONS.map((row) => (
                    <tr key={row.id} className="hover:bg-white transition-colors">
                      <th scope="row" className="py-4 px-6 font-serif text-lg font-medium text-[#161B26]">
                        {row.configuration}
                      </th>
                      <td data-label="Area Range" className="py-4 px-6 text-[#374151] font-medium whitespace-nowrap">
                        {row.areaRange}
                      </td>
                      <td data-label="Indicative Pricing" className="py-4 px-6 font-semibold text-[#161B26] whitespace-nowrap">
                        {row.indicativePrice}
                      </td>
                      <td data-label="Market Notes" className="py-4 px-6 text-xs text-[#4B5563] max-w-sm">
                        {row.rateNote}
                      </td>
                      <td data-label="Action" className="py-4 px-6 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openPopup(`Get Cost Sheet – ${row.configuration}`)}
                            className="lead-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-xs transition-colors whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Get All-Inclusive Cost Sheet</span>
                          </button>
                          <a
                            href={buildWaHref(`${DEFAULT_WA_TEXT} ${row.waSuffix}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp cost sheet for ${row.configuration}`}
                            className="whatsapp-btn inline-flex items-center justify-center p-2 rounded-full bg-[#1C6E4C] hover:bg-[#16593D] text-white transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-[#FAF8F4] border border-[#E5DFD3] p-5 text-xs text-[#4B5563] leading-relaxed">
              <strong className="text-[#8C6418] uppercase tracking-wider font-semibold">Cost Sheet Breakdown Note: </strong>
              Indicative prices exclude floor-rise charges (~₹20/sq. ft./floor), preferential location charges (PLC ~5% for premium views), covered parking, Grand Prism Clubhouse membership, and applicable government levies (5% GST, 5.5% stamp + transfer duty, and 0.5% registration). Request an exact stack-wise cost sheet from Naani Projects.
            </div>
          </div>
        </section>

        {/* SLOT 3: GRAND PRISM CLUBHOUSE (~25,000 sq. ft., G+5) & SPECIFICATIONS */}
        <section id="clubhouse" className="py-16 lg:py-24 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Grand Prism Clubhouse · ~25,000 sq. ft. (G+5)
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26] leading-tight">
                  Dedicated G+5 Clubhouse, Infinity Pool &amp; 20m × 11m Sky Bridge
                </h2>
                <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed">
                  Housed inside a separate G+5 architectural pavilion, the <em>Grand Prism Clubhouse</em> integrates 55+ lifestyle amenities — from an infinity pool deck, mini cinema theatre, and grand banquet hall to social lounges — complemented by the 20m × 11m sky bridge and 58th-floor tower sky amenities.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => openPopup("Clubhouse – Explore Grand Prism Clubhouse")}
                    className="lead-btn px-6 py-3 rounded-full bg-[#161B26] hover:bg-[#242C3D] text-white font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
                  >
                    <Waves className="w-4 h-4 text-[#E5C67E]" />
                    <span>Request Clubhouse Amenity Guide</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <EditorialAssetPlaceholder
                  title="Grand Prism Clubhouse (~25,000 sq. ft., G+5)"
                  subtitle="Separate G+5 clubhouse building featuring mini theatre, banquet hall & fitness center."
                  assetHint="src/assets/godrej-epoque/grand-prism-clubhouse.jpg"
                  aspectClass="min-h-[260px] bg-white"
                  actionLabel="Request Clubhouse Exterior"
                  onAction={() => openPopup("Clubhouse Slot – Grand Prism Exterior")}
                />
                <EditorialAssetPlaceholder
                  title="Swimming Pool & Infinity Pool Deck"
                  subtitle="Temperature-controlled pool, leisure decks & social lounges overlooking Kokapet."
                  assetHint="src/assets/godrej-epoque/infinity-pool.jpg"
                  aspectClass="min-h-[260px] bg-white"
                  actionLabel="Request Pool & Deck Views"
                  onAction={() => openPopup("Clubhouse Slot – Infinity Pool Views")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {AMENITY_GROUPS.map((group) => {
                const Icon = group.icon;
                return (
                  <div
                    key={group.title}
                    className="rounded-2xl border border-[#E5DFD3] bg-white p-6 space-y-4"
                  >
                    <div className="flex items-center gap-2.5 text-[#8C6418] border-b border-[#F0ECE2] pb-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-[#161B26]">
                        {group.title}
                      </h3>
                    </div>
                    <ul className="space-y-2.5 text-sm text-[#374151]">
                      {group.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[#8C6418] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SLOT 4: MASTER PLAN & FLOOR PLANS (Tabbed View + Native Lightbox) */}
        <section id="floor-plans" className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Site Plan &amp; Tower Stack Blueprints
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                  Master Plan &amp; Floor Plans
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Godrej Epoque master plan and floor plan tabs"
                className="flex items-center gap-1 overflow-x-auto border-b border-[#E5DFD3] pb-0.5 shrink-0"
              >
                {MASTER_AND_PLAN_TABS.map((tab) => {
                  const isSelected = activePlanTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActivePlanTab(tab.id)}
                      className={`relative px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        isSelected
                          ? "text-[#8C6418] after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#C99A3B]"
                          : "text-[#6B7280] hover:text-[#161B26]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl border border-[#E5DFD3] bg-[#FAF8F4] p-6 sm:p-8">
              <div className="lg:col-span-7">
                <div
                  onClick={() =>
                    setLightboxData({
                      title: activePlan.title,
                      subtitle: `${activePlan.subtitle} (Drop ${activePlan.assetSlot} once uploaded.)`,
                    })
                  }
                  className="cursor-pointer"
                >
                  <EditorialAssetPlaceholder
                    title={`${activePlan.label} Layout Plan Slot`}
                    subtitle="Click to zoom layout specifications or request the official developer floor plan PDF."
                    assetHint={activePlan.assetSlot}
                    aspectClass="min-h-[300px] bg-white"
                    actionLabel="Download Floor Plans PDF"
                    onAction={() => openPopup(`Floor Plans Tab – ${activePlan.label}`)}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <h3 className="font-serif text-2xl font-medium text-[#161B26]">
                  {activePlan.title}
                </h3>
                <p className="text-sm text-[#4B5563] leading-relaxed">{activePlan.subtitle}</p>
                <ul className="space-y-2 text-sm text-[#374151]">
                  {activePlan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#8C6418] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => openPopup(`Download Floor Plans – ${activePlan.label}`)}
                    className="lead-btn px-5 py-2.5 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Floor Plans</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxData({
                        title: activePlan.title,
                        subtitle: activePlan.subtitle,
                      })
                    }
                    className="px-4 py-2.5 rounded-full bg-white border border-[#E5DFD3] hover:border-[#C99A3B] text-[#161B26] font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#8C6418]" />
                    <span>Preview Zoom</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SLOT 5: INTERIOR / MODEL FLAT GALLERY */}
        <section id="interiors" className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Model Residence &amp; Interior Finishes
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Interior &amp; Skyline Model Flat Views
              </h2>
              <p className="text-sm text-[#4B5563]">
                Performance double-glazed aluminium windows, mosquito mesh tracks, 7-ft engineered hardwood doors &amp; skyline views across Neopolis.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  title: "Art-Deco Living Lounge",
                  sub: "Expansive double-glazed windows framing Neopolis skyline horizons.",
                  hint: "src/assets/godrej-epoque/interior-living.jpg",
                },
                {
                  title: "Formal Dining & Kitchen",
                  sub: "Seamless living-dining expanse & utility provisions for large families.",
                  hint: "src/assets/godrej-epoque/interior-dining.jpg",
                },
                {
                  title: "Master Bedroom Suite",
                  sub: "Acoustic double-glazed sliders, hardwood frames & private balcony deck.",
                  hint: "src/assets/godrej-epoque/interior-bedroom.jpg",
                },
                {
                  title: "Skyline Balcony Views",
                  sub: "Elevated views across Kokapet SEZ, Financial District & Osman Sagar.",
                  hint: "src/assets/godrej-epoque/interior-balcony.jpg",
                },
              ].map((card) => (
                <EditorialAssetPlaceholder
                  key={card.title}
                  title={card.title}
                  subtitle={card.sub}
                  assetHint={card.hint}
                  aspectClass="h-56 bg-white"
                  actionLabel="Book Model Flat Preview"
                  onAction={() => openPopup(`Model Flat Preview – ${card.title}`)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 7: LOCATION & CONNECTIVITY + MAP */}
        <section id="connectivity" className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="text-center max-w-3xl mx-auto space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold inline-flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" /> Neopolis, Kokapet · Plot No. 16 · 500075
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Location &amp; Connectivity Highlights
              </h2>
              <p className="text-sm text-[#4B5563]">
                {LOCATION_ADDRESS} — ~2 mins from ORR Exit 1A / Trumpet Interchange, ~5 mins to Kokapet SEZ &amp; ~4 km from Financial District.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {CONNECTIVITY_GROUPS.map((group) => {
                const Icon = group.icon;
                return (
                  <div
                    key={group.title}
                    className="rounded-2xl border border-[#E5DFD3] bg-[#FAF8F4] p-6 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-[#8C6418] font-semibold text-xs uppercase tracking-wider">
                      <Icon className="w-4 h-4" />
                      <span>{group.title}</span>
                    </div>
                    <div className="divide-y divide-[#E5DFD3]">
                      {group.items.map((item) => (
                        <div
                          key={item.label}
                          className="py-3 flex items-center justify-between gap-2 text-sm"
                        >
                          <span className="text-[#374151]">{item.label}</span>
                          <span className="font-semibold text-[#161B26] shrink-0 text-xs">
                            {item.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#E5DFD3] shadow-sm bg-[#FAF8F4]">
              <iframe
                title="Godrej Epoque Neopolis Kokapet Location Map"
                src="https://www.google.com/maps?q=Neopolis+Kokapet+Hyderabad+500075&output=embed"
                width="100%"
                height="400"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>

        {/* SECTION 8: WHY BUY THROUGH NAANI.IN */}
        <section id="why-naani" className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Trusted Advisory Strip
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Why Buy Through Naani.in
              </h2>
              <p className="text-sm text-[#4B5563]">
                Zero-brokerage advisory for Plot 16, Neopolis &amp; West Hyderabad ultra-luxury high-rises.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {TRUST_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-2xl border border-[#E5DFD3] bg-white p-6 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-full bg-[#C99A3B]/15 border border-[#C99A3B]/35 flex items-center justify-center text-[#8C6418]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-serif text-lg font-medium text-[#161B26]">{pillar.title}</h3>
                    <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">{pillar.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 9: FAQ ACCORDION */}
        <section id="faqs" className="py-16 lg:py-20 bg-white border-t border-[#E5DFD3]">
          <div className="max-w-4xl mx-auto px-4 sm:px-8">
            <div className="text-center mb-10 space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Buyer Due Diligence
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Frequently Asked Questions
              </h2>
            </div>

            <Accordion type="single" collapsible className="space-y-3">
              {FAQS.map((faq, idx) => (
                <AccordionItem
                  key={idx}
                  value={`faq-${idx}`}
                  className="rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] px-6"
                >
                  <AccordionTrigger className="text-[#161B26] font-semibold text-left hover:text-[#8C6418] py-4 text-sm sm:text-base hover:no-underline">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-[#4B5563] text-sm leading-relaxed pb-5">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* SECTION 10: WARM ARCHITECTURAL CHARCOAL CTA CONTRAST SECTION */}
        <section className="py-16 lg:py-20 bg-[#161B26] text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-8 text-center space-y-6">
            <span className="text-xs uppercase tracking-[0.2em] text-[#E5C67E] font-semibold">
              Direct Naani Projects Advisory · TG RERA {RERA_NUMBER}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-white">
              Experience {PROJECT_NAME} at Neopolis, Kokapet
            </h2>
            <p className="text-sm text-stone-300 max-w-2xl mx-auto leading-relaxed">
              Request Tower 1 &amp; Tower 2 availability, official floor plans, and a complete stack-wise cost sheet including floor rise, PLC &amp; statutory taxes.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => openPopup("Footer CTA – Schedule Site Visit")}
                className="lead-btn px-6 py-3 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Schedule Site Visit</span>
              </button>
              <button
                type="button"
                onClick={() => openPopup("Footer CTA – Download Brochure & Cost Sheet")}
                className="lead-btn px-6 py-3 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 text-white font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Brochure &amp; Cost Sheet</span>
              </button>
              <a
                href={buildWaHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="whatsapp-btn inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#1C6E4C] hover:bg-[#16593D] text-white font-medium text-xs sm:text-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp +91 94939 43946</span>
              </a>
              <a
                href={PHONE_HREF}
                className="call-btn inline-flex items-center gap-2 px-5 py-3 rounded-full border border-white/25 text-[#E5C67E] hover:text-white font-medium text-xs sm:text-sm transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>{PHONE_NUMBER}</span>
              </a>
            </div>
          </div>
        </section>

        {/* SUBTLE RERA & PRICING FOOTER DISCLAIMER */}
        <footer className="py-6 bg-[#F3EFE6] text-[#57534E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 text-[11px] leading-relaxed space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[#161B26] font-semibold">
              <span>
                TG RERA Registration: <span className="font-mono text-[#8C6418]">{RERA_NUMBER}</span> · HMDA Permit:{" "}
                <span className="font-mono text-[#8C6418]">{HMDA_PERMIT}</span> · RERA Completion: 20 August 2031
              </span>
              <a
                href="https://rera.telangana.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8C6418] hover:underline inline-flex items-center gap-1"
              >
                Verify on TG RERA Portal <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p>
              <strong>*Disclaimer:</strong> Prices, area bands, specifications, and unit availability are subject to developer revision (Godrej Properties Limited) and exclude applicable statutory charges (5% GST, 5.5% stamp + transfer duty, 0.5% registration), floor rise, PLC, parking, clubhouse membership, and extras unless explicitly specified.
            </p>
          </div>
        </footer>
      </div>

      {/* NATIVE ACCESSIBLE <dialog> LIGHTBOX */}
      <dialog
        ref={lightboxRef}
        aria-labelledby="gep-lightbox-title"
        onClose={() => setLightboxData(null)}
        onPointerDown={(e) => {
          const dlg = lightboxRef.current;
          if (dlg) pointerDownOutsideRef.current = isOutsideDialog(e, dlg);
        }}
        onPointerUp={(e) => {
          const dlg = lightboxRef.current;
          if (dlg && pointerDownOutsideRef.current && isOutsideDialog(e, dlg)) {
            setLightboxData(null);
          }
          pointerDownOutsideRef.current = false;
        }}
        className="gep-lightbox m-auto max-w-4xl w-[calc(100%-2rem)] rounded-2xl border border-[#E5DFD3] bg-[#141923] p-5 sm:p-6 text-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h1 id="gep-lightbox-title" className="text-base sm:text-lg font-medium text-white">
            {lightboxData?.title || PROJECT_NAME}
          </h1>
          <button
            type="button"
            autoFocus
            onClick={() => setLightboxData(null)}
            aria-label="Close lightbox"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {lightboxData?.src ? (
          <img
            src={lightboxData.src}
            alt={lightboxData.alt || lightboxData.title}
            className="w-full max-h-[70vh] object-contain rounded-xl bg-black/40"
          />
        ) : (
          <div className="rounded-xl border border-dashed border-[#C99A3B]/50 bg-[#1B2231] p-8 text-center space-y-4">
            <ImagePlus className="w-10 h-10 text-[#E5C67E] mx-auto" />
            <p className="text-sm text-stone-200 max-w-lg mx-auto">{lightboxData?.subtitle}</p>
            <button
              type="button"
              onClick={() => {
                setLightboxData(null);
                openPopup(`Lightbox Request – ${lightboxData?.title || "Floor Plan"}`);
              }}
              className="px-5 py-2.5 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-xs inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Request Official High-Res PDF
            </button>
          </div>
        )}

        {lightboxData?.src && lightboxData?.subtitle && (
          <p className="text-xs text-stone-300 mt-3 text-center">{lightboxData.subtitle}</p>
        )}
      </dialog>

      {/* MOBILE STICKY ACTION BAR */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5DFD3] p-2.5 px-3 grid grid-cols-3 gap-2 shadow-2xl">
        <a
          href={PHONE_HREF}
          className="call-btn flex items-center justify-center gap-1.5 border border-[#D6CFC2] text-[#161B26] py-2.5 rounded-full text-xs font-semibold"
        >
          <Phone size={14} className="text-[#8C6418]" /> Call
        </a>
        <a
          href={buildWaHref()}
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp-btn flex items-center justify-center gap-1.5 bg-[#1C6E4C] text-white py-2.5 rounded-full text-xs font-semibold"
        >
          <MessageCircle size={14} /> WhatsApp
        </a>
        <button
          type="button"
          onClick={() => openPopup("Mobile Sticky – Cost Sheet")}
          className="lead-btn flex items-center justify-center gap-1.5 bg-[#C99A3B] text-[#141923] py-2.5 rounded-full text-xs font-semibold"
        >
          <Download size={14} /> Cost Sheet
        </button>
      </div>

      {/* Existing LeadCapturePopup & ScrollTriggerPopup */}
      <LeadCapturePopup
        open={popupOpen}
        onOpenChange={setPopupOpen}
        source={popupSource}
        projectName={PROJECT_NAME}
      />
      <ScrollTriggerPopup projectName={PROJECT_NAME} />
    </>
  );
}
