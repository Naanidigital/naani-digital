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
  ArrowUpRight,
  Award,
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Handshake,
  ImagePlus,
  Layers,
  Maximize2,
  MessageCircle,
  Phone,
  Plane,
  Scale,
  ShieldCheck,
  TrainFront,
  Trees,
  Waves,
  X,
} from "lucide-react";

import heroImg from "@/assets/godrej-regal-pavilion/hero.jpg";
import towerElevationImg from "@/assets/godrej-regal-pavilion/tower-elevation-angle.jpg";
import entranceFountainImg from "@/assets/godrej-regal-pavilion/entrance-fountain.jpg";
import grandLobbyImg from "@/assets/godrej-regal-pavilion/grand-lobby.jpg";
import courtyardAmphitheatreImg from "@/assets/godrej-regal-pavilion/courtyard-amphitheatre.jpg";
import clubRegaliaImg from "@/assets/godrej-regal-pavilion/club-regalia.jpg";
import clubInfinityPoolImg from "@/assets/godrej-regal-pavilion/club-infinity-pool.jpg";
import clubBanquetImg from "@/assets/godrej-regal-pavilion/club-banquet.jpg";

const PROJECT_NAME = "Godrej Regal Pavilion";
const DEVELOPER_NAME = "Godrej Properties Limited";
const LOCATION_ADDRESS =
  "Survey Nos. 253/P, 254, 255, 256/P, 259/P, Gaganpahad, Rajendra Nagar, Ranga Reddy, Hyderabad, Telangana 500077";
const RERA_NUMBER = "P02400009910";
const PAGE_URL =
  "https://www.naani.in/projects/godrej-regal-pavilion-rajendra-nagar-hyderabad";
const PHONE_NUMBER = "+91 94939 43946";
const PHONE_HREF = "tel:+919493943946";

const DEFAULT_WA_TEXT =
  "Hi Naani team, I'm interested in Godrej Regal Pavilion, Rajendra Nagar. Please share the latest availability, floor plans, and all-inclusive cost sheet.";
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
    id: "2bhk",
    configuration: "2 BHK",
    areaRange: "1,308 – 1,352 sq. ft.",
    indicativePrice: "~₹1.29 Cr – ₹1.37 Cr",
    rateNote: "Indicative base rate ~₹9,862/sq. ft. on 99acres for 1,308 sq. ft.",
    waSuffix: "Specifically interested in 2 BHK (1,308–1,352 sq. ft.) options.",
  },
  {
    id: "3bhk",
    configuration: "3 BHK",
    areaRange: "1,643 – 2,017 sq. ft.",
    indicativePrice: "~₹1.59 Cr – ₹1.97 Cr",
    rateNote:
      "Indicative rate ~₹9,674 – ₹9,677/sq. ft. on 99acres for 1,643–1,873 sq. ft.",
    waSuffix: "Specifically interested in 3 BHK (1,643–2,017 sq. ft.) options.",
  },
  {
    id: "3.5bhk",
    configuration: "3.5 BHK",
    areaRange: "~2,674 sq. ft.",
    indicativePrice: "~₹2.25 Cr",
    rateNote: "Indicative base ~₹8,400/sq. ft. on Relai",
    waSuffix: "Specifically interested in 3.5 BHK (~2,674 sq. ft.) options.",
  },
  {
    id: "4bhk",
    configuration: "4 BHK",
    areaRange: "2,883 – 3,571 sq. ft.",
    indicativePrice: "~₹2.42 Cr – ₹3.00 Cr",
    rateNote: "Indicative base ~₹8,400/sq. ft. on Relai",
    waSuffix: "Specifically interested in 4 BHK (2,883–3,571 sq. ft.) options.",
  },
];

const MASTER_AND_PLAN_TABS = [
  {
    id: "master-plan",
    label: "Master Plan",
    title: "~12.5 Acre Royal Nawaab Master Plan · 9 Towers (4B + G + 33/35)",
    subtitle:
      "Vaastu-compliant master plan with ~70%–80% open space, Miyawaki planting zones, stone amphitheatre, colonnade fountain courtyards, and Club Regalia (75,000 sq. ft., G+5).",
    highlights: [
      "Survey Nos. 253/P, 254, 255, 256/P, 259/P, Gaganpahad, Rajendra Nagar",
      "~1,926 Residences across 9 Towers (marketed as 2,000+ units)",
      "TG RERA No.: P02400009910 · RERA Possession July 2030",
    ],
    assetSlot: "src/assets/godrej-regal-pavilion/masterplan.jpg",
  },
  {
    id: "2bhk",
    label: "2 BHK",
    title: "2 BHK Vaastu Floor Plans (1,308 – 1,352 sq. ft.)",
    subtitle:
      "Well-proportioned 2-bedroom neoclassical homes (~₹1.29 Cr – ₹1.37 Cr) with 3.05 m (10 ft) floor-to-floor height and vitrified living/dining decks.",
    highlights: [
      "Area Band: 1,308 – 1,352 sq. ft.",
      "Indicative Pricing: ~₹1.29 Cr – ₹1.37 Cr",
      "2350 mm (~8-ft) teak/hardwood main door & UPVC sliding windows",
    ],
    assetSlot: "src/assets/godrej-regal-pavilion/floorplan-2bhk.jpg",
  },
  {
    id: "3bhk",
    label: "3 BHK",
    title: "3 BHK Floor Plans (1,643 – 2,017 sq. ft.)",
    subtitle:
      "Spacious family layouts (~₹1.59 Cr – ₹1.97 Cr) featuring laminated wooden bedroom flooring and landscaped courtyard perspectives.",
    highlights: [
      "Area Band: 1,643 – 2,017 sq. ft.",
      "Indicative Pricing: ~₹1.59 Cr – ₹1.97 Cr",
      "RCC shear wall structure with full power backup",
    ],
    assetSlot: "src/assets/godrej-regal-pavilion/floorplan-3bhk.jpg",
  },
  {
    id: "3.5bhk",
    label: "3.5 BHK",
    title: "3.5 BHK Floor Plans (~2,674 sq. ft.)",
    subtitle:
      "Expansive 3-bedroom + study/staff suite (~₹2.25 Cr indicative) crafted for multi-generational living and dedicated home-office zones.",
    highlights: [
      "Area Band: ~2,674 sq. ft.",
      "Indicative Pricing: ~₹2.25 Cr (~₹8,400/sq. ft. base on Relai)",
      "Anti-skid ceramic utility/bath finishes & high-speed elevators",
    ],
    assetSlot: "src/assets/godrej-regal-pavilion/floorplan-3.5bhk.jpg",
  },
  {
    id: "4bhk",
    label: "4 BHK",
    title: "4 BHK Royal Residences (2,883 – 3,571 sq. ft.)",
    subtitle:
      "Flagship neoclassical corner sky residences (~₹2.42 Cr – ₹3.00 Cr) across 33/35-storey high-rise towers.",
    highlights: [
      "Area Band: 2,883 – 3,571 sq. ft.",
      "Indicative Pricing: ~₹2.42 Cr – ₹3.00 Cr",
      "Grand foyer, 3.05 m ceiling volume & Club Regalia privileges",
    ],
    assetSlot: "src/assets/godrej-regal-pavilion/floorplan-4bhk.jpg",
  },
];

const GALLERY_ITEMS = [
  {
    title: "Royal Nawaab Neoclassical Panorama",
    caption: "9 High-Rise Towers · ~12.5 Acres · 4B + G + 33/35 Floors",
    src: heroImg,
    alt: "Godrej Regal Pavilion Gaganpahad Rajendra Nagar Royal Nawaab neoclassical towers exterior panorama",
  },
  {
    title: "Twin Neoclassical Tower Facades",
    caption: "Ivory-and-gold architectural elevation",
    src: towerElevationImg,
    alt: "Godrej Regal Pavilion twin ivory and gold neoclassical high-rise towers",
  },
  {
    title: "Colonnade Gateway & Tiered Fountain",
    caption: "Curved sandstone arrival colonnade & floral courts",
    src: entranceFountainImg,
    alt: "Godrej Regal Pavilion neoclassical entrance colonnade and water fountain courtyard",
  },
  {
    title: "Palatial Entrance Lobby & Concierge",
    caption: "Marble arrival foyer & coffered ceiling lounge",
    src: grandLobbyImg,
    alt: "Godrej Regal Pavilion marble reception lobby with palm urns and warm coffered ceiling",
  },
  {
    title: "Stepped Courtyard Amphitheatre",
    caption: "~70%–80% open space, stone terraces & palm groves",
    src: courtyardAmphitheatreImg,
    alt: "Godrej Regal Pavilion curved stone outdoor amphitheatre framed by landscaped greenery",
  },
];

const AMENITY_GROUPS = [
  {
    title: "Clubhouse (Club Regalia · 75,000 sq. ft., G+5)",
    icon: Waves,
    items: [
      "Rooftop / Olympic-length infinity pool & indoor heated pool",
      "Fully equipped gym, aerobics & dance room",
      "Luxury spa, salon & wellness suites",
      "Mini theatre, grand banquet/party hall, restaurant & café",
      "Business meeting/conference rooms & private guest rooms",
      "Indoor games, pool table, table tennis & squash courts",
      "In-campus supermarket, creche & indoor kids' play area",
    ],
  },
  {
    title: "Outdoor, Miyawaki & Sports",
    icon: Trees,
    items: [
      "Miyawaki planting zone & central landscaped courtyards",
      "Dedicated jogging & cycling tracks + skating rink",
      "Pickleball court, tennis court, basketball court & cricket net",
      "Golf putting green & giant outdoor chess board",
      "Stone amphitheatre, barbecue pavilion, senior & kids' zones",
    ],
  },
  {
    title: "Structure, Elevators & Interiors",
    icon: Layers,
    items: [
      "RCC shear wall construction with 3.05 m (10 ft) ceiling height",
      "Vitrified tiles in foyer, living, dining & corridors",
      "Laminated wooden bedrooms; anti-skid bath & utility tiles",
      "2350 mm (~8-ft) teak/hardwood main door & UPVC sliding windows",
      "Toshiba/Schindler/Johnson lifts, full backup & 24/7 CCTV",
    ],
  },
];

const CONNECTIVITY_GROUPS = [
  {
    title: "Highway & International Airport",
    icon: Plane,
    items: [
      { label: "NH-44 (Bengaluru Highway)", detail: "Just off NH-44" },
      { label: "Outer Ring Road (ORR)", detail: "~2.4 km (straight-line)" },
      { label: "Rajiv Gandhi International Airport", detail: "~6.8 km (~10 min drive)" },
    ],
  },
  {
    title: "Rail & Transit",
    icon: TrainFront,
    items: [
      { label: "Budvel Railway Station", detail: "Close proximity" },
      { label: "Umdanagar Railway Station", detail: "Quick drive" },
      { label: "MGBS Bus Station", detail: "~12.3 km (straight-line)" },
    ],
  },
  {
    title: "Employment & IT Hubs",
    icon: Building2,
    items: [
      { label: "Adibatla Aerospace & SEZ", detail: "~16.2 km (straight-line)" },
      { label: "Financial District & Gachibowli", detail: "Direct ORR link" },
      { label: "Neopolis Kokapet", detail: "Seamless ORR commute" },
    ],
  },
];

const TRUST_PILLARS = [
  {
    icon: Scale,
    title: "Unbiased Project Comparisons",
    desc: "Transparent review across Rajendra Nagar, Budvel, Kokapet & Airport corridor launches.",
  },
  {
    icon: Calendar,
    title: "Guided Site Visits",
    desc: "Dedicated tours of the Gaganpahad, Rajendra Nagar site & experience center.",
  },
  {
    icon: Handshake,
    title: "Price Negotiation Support",
    desc: "Clarity on base rates, floor-rise slabs, PLC & builder payment schedules.",
  },
  {
    icon: FileCheck2,
    title: "TG RERA Verification",
    desc: `Independent checks across TG RERA ${RERA_NUMBER} & July 2030 timelines.`,
  },
  {
    icon: Award,
    title: "Home Loan Assistance",
    desc: "Comparative bank sanction coordination for salaried & NRI buyers.",
  },
  {
    icon: BadgeCheck,
    title: "After-Sales Support",
    desc: "Single-point relationship care from booking allotment to handover.",
  },
];

const FAQS = [
  {
    q: "What is the TG RERA number for Godrej Regal Pavilion?",
    a: `Godrej Regal Pavilion is registered under Telangana RERA number ${RERA_NUMBER}. Buyers can independently verify registration records and tower milestones on the official TG RERA portal.`,
  },
  {
    q: "What is the possession timeline?",
    a: "The possession timeline is July 2030 as per RERA-listed trackers across the 9 residential towers (4B + G + 33/35 floors).",
  },
  {
    q: "What configurations and indicative prices are available?",
    a: "Residences are offered in 2 BHK (1,308–1,352 sq. ft.) at ~₹1.29 Cr – ₹1.37 Cr, 3 BHK (1,643–2,017 sq. ft.) at ~₹1.59 Cr – ₹1.97 Cr, 3.5 BHK (~2,674 sq. ft.) at ~₹2.25 Cr, and 4 BHK (2,883–3,571 sq. ft.) at ~₹2.42 Cr – ₹3.00 Cr, excluding floor rise, PLC, parking, corpus fund, clubhouse, and government charges (GST, stamp duty, registration).",
  },
  {
    q: "How large is the project and clubhouse?",
    a: "Spread over ~12.5 acres (marketed as ~13 acres), the community features 9 towers, ~1,926 residences (marketed as 2,000+ units), and a 75,000 sq. ft. G+5 clubhouse called Club Regalia.",
  },
  {
    q: "How close is it to the airport and ORR?",
    a: "Located off NH-44 at Gaganpahad, Rajendra Nagar (500077), it is ~2.4 km straight-line from the Outer Ring Road (ORR) and ~6.8 km straight-line (~10 min drive) to Rajiv Gandhi International Airport (Shamshabad).",
  },
];

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "RealEstateListing",
      name: "Godrej Regal Pavilion, Gaganpahad, Rajendra Nagar, Hyderabad",
      description:
        "Royal Nawaab-themed modern neoclassical high-rise gated community by Godrej Properties Limited at Gaganpahad, Rajendra Nagar, Hyderabad. ~12.5 acres, 9 towers (4B+G+33/35), ~1,926 residences in 2, 3, 3.5 & 4 BHK formats (~₹1.29 Cr+), 75,000 sq. ft. Club Regalia (G+5), possession July 2030, TG RERA P02400009910.",
      url: PAGE_URL,
      image: heroImg,
      datePosted: "2026-12-29",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Survey Nos. 253/P, 254, 255, 256/P, 259/P, Gaganpahad, Rajendra Nagar",
        addressLocality: "Hyderabad",
        addressRegion: "Telangana",
        postalCode: "500077",
        addressCountry: "IN",
      },
      offers: {
        "@type": "Offer",
        priceCurrency: "INR",
        price: "12900000",
        url: PAGE_URL,
      },
    },
    {
      "@type": "Residence",
      name: PROJECT_NAME,
      url: PAGE_URL,
      description:
        "Vaastu-compliant neoclassical high-rise residences with ~70%–80% open spaces, Club Regalia (75,000 sq. ft., G+5), and Olympic-length infinity pool near Shamshabad Airport and ORR.",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Gaganpahad, Rajendra Nagar",
        addressLocality: "Ranga Reddy, Hyderabad",
        addressRegion: "Telangana",
        postalCode: "500077",
        addressCountry: "IN",
      },
      amenityFeature: [
        "Club Regalia (75,000 sq. ft., G+5 Palace-Themed Clubhouse)",
        "Rooftop / Olympic-Length Infinity Pool & Indoor Pool",
        "Miyawaki Planting Zone & Stepped Stone Amphitheatre",
        "Mini Theatre, Banquet Hall, Spa, Salon, Restaurant & Cafe",
        "Pickleball, Tennis, Basketball & Squash Courts + Golf Putting Green",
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

export default function GodrejRegalPavilionPage() {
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
    const key = "timed_popup_godrej_regal_pavilion";
    if (sessionStorage.getItem(key)) return;
    const t = setTimeout(() => {
      openPopup("Auto Popup – Godrej Regal Pavilion");
      sessionStorage.setItem(key, "done");
    }, 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const key = "exit_popup_godrej_regal_pavilion";
    if (sessionStorage.getItem(key)) return;
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "done");
        openPopup("Exit Intent – Godrej Regal Pavilion");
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
        title="Godrej Regal Pavilion Rajendra Nagar | Price, Floor Plans, RERA & Brochure | Naani"
        description="Explore Godrej Regal Pavilion at Gaganpahad, Rajendra Nagar by Godrej Properties. 2, 3, 3.5 & 4 BHK neoclassical residences (~₹1.29 Cr+), possession July 2030, 75,000 sq. ft. Club Regalia, TG RERA P02400009910."
        canonicalUrl={PAGE_URL}
        keywords="Godrej Regal Pavilion, Godrej Regal Pavilion Rajendra Nagar, Godrej Gaganpahad Hyderabad, Club Regalia, TG RERA P02400009910, 2 BHK Rajendra Nagar, 3 BHK Rajendra Nagar, 4 BHK Rajendra Nagar"
        ogImage={heroImg}
        structuredData={structuredData}
      />

      {/* Responsive Table & Native Dialog Styles (Modern Web Guidance) */}
      <style>{`
        .grp-lightbox:modal {
          overscroll-behavior: contain;
        }
        .grp-lightbox::backdrop {
          background: rgba(15, 20, 30, 0.85);
          backdrop-filter: blur(6px);
          overflow: hidden;
          overscroll-behavior: contain;
        }
        .grp-table-wrap {
          overflow-x: auto;
          container-type: inline-size;
        }
        @container (width < 640px) {
          .grp-pricing-table, .grp-pricing-table thead, .grp-pricing-table tbody, .grp-pricing-table tr, .grp-pricing-table th, .grp-pricing-table td {
            display: block;
          }
          .grp-pricing-table thead {
            display: none;
          }
          .grp-pricing-table tr {
            margin-block-end: 0.875rem;
            border: 1px solid #E5DFD3;
            border-radius: 0.875rem;
            padding: 0.875rem 1rem;
            background: #FFFFFF;
          }
          .grp-pricing-table td {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 0.75rem;
            padding-block: 0.45rem;
            border: none;
            text-align: right;
          }
          .grp-pricing-table td::before {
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
        {/* FULL-BLEED ARCHITECTURAL HERO */}
        <section className="relative">
          <div className="relative min-h-[560px] lg:min-h-[620px] flex items-end overflow-hidden bg-[#141923]">
            <img
              src={heroImg}
              alt="Godrej Regal Pavilion Royal Nawaab-inspired neoclassical high-rise towers at Gaganpahad, Rajendra Nagar"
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
                  <Link to="/projects-in-rajendra-nagar" className="hover:text-white transition-colors">
                    Rajendra Nagar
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
                  Under Construction · {DEVELOPER_NAME} · Royal Nawaab Neoclassical
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium text-white tracking-tight leading-[1.08]">
                  {PROJECT_NAME}
                  <span className="block text-2xl sm:text-3xl lg:text-4xl text-[#E5C67E] font-normal mt-1">
                    Gaganpahad, Rajendra Nagar
                  </span>
                </h1>
                <p className="text-sm sm:text-base text-stone-200 font-light leading-relaxed max-w-2xl">
                  <strong className="font-medium text-white">{LOCATION_ADDRESS}</strong> — spanning{" "}
                  <strong className="font-medium text-white">~12.5 Acres</strong> (9 Towers · 4B+G+33/35 Floors) with ~70%–80% open space, ~1,926 Vaastu-compliant residences in{" "}
                  <strong className="font-medium text-white">2, 3, 3.5 &amp; 4 BHK</strong> layouts, and the 75,000 sq. ft.{" "}
                  <strong className="font-medium text-white">Club Regalia (G+5)</strong>.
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

          {/* FLOATING ARCHITECTURAL SUMMARY BAR */}
          <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-8 -mt-14 lg:-mt-16">
            <div className="bg-white border border-[#E5DFD3] rounded-2xl shadow-[0_18px_50px_-15px_rgba(20,25,35,0.12)] grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[#EDE8DD]">
              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Indicative Starting
                </div>
                <div className="font-serif text-base sm:text-lg lg:text-[18px] xl:text-[19px] text-[#161B26] mt-1 font-medium whitespace-nowrap">
                  ~₹1.29 Cr – ₹3.00 Cr
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">2, 3, 3.5 &amp; 4 BHK</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Land Area &amp; Open Space
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  ~12.5 Acres
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">~70%–80% Open · ~13 Ac Mktd</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Architecture
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  9 Towers · 33/35F
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">4B+G+33/35 · ~1,926 Units</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Club Regalia (G+5)
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  ~75,000 sq. ft.
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">Palace-Themed Clubhouse</div>
              </div>

              <div className="col-span-2 md:col-span-1 p-5 sm:p-6 flex flex-col justify-between bg-[#FAF8F4] rounded-b-2xl md:rounded-b-none md:rounded-r-2xl">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                    Possession &amp; RERA
                  </div>
                  <div className="text-sm font-semibold text-[#161B26] mt-1">July 2030</div>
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

        {/* SECTION 2: PROJECT GALLERY & COURTYARDS */}
        <section id="gallery" className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Royal Nawaab Architecture &amp; Grounds
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                  Project Gallery &amp; Courtyards
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openPopup("Gallery – Download Brochure & Media")}
                className="px-5 py-2.5 rounded-full bg-white border border-[#E5DFD3] hover:border-[#C99A3B] text-xs font-semibold text-[#161B26] inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#8C6418]" />
                <span>Download Brochure &amp; Cost Sheet</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {GALLERY_ITEMS.map((item) => (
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
                title="Miyawaki Planting & Night Views"
                subtitle="Dense Miyawaki forest trails & evening architectural lighting renders."
                assetHint="src/assets/godrej-regal-pavilion/miyawaki-night.jpg"
                aspectClass="min-h-[320px]"
                actionLabel="Request Miyawaki & Night Views"
                onAction={() => openPopup("Gallery – Request Miyawaki & Night Views")}
              />
            </div>
          </div>
        </section>

        {/* SECTION 3: CONFIGURATIONS & INDICATIVE PRICING TABLE */}
        <section id="pricing" className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="max-w-3xl space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Vaastu-Compliant Residences &amp; Indicative Price Matrix
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Configurations &amp; Indicative Pricing
              </h2>
              <p className="text-sm text-[#4B5563]">
                Explore indicative price bands across 2 BHK, 3 BHK, 3.5 BHK, and 4 BHK layouts at Godrej Regal Pavilion.
              </p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="grp-pricing-caption"
              className="grp-table-wrap rounded-2xl border border-[#E5DFD3] bg-[#FAF8F4]/50"
            >
              <table className="grp-pricing-table w-full text-left border-collapse">
                <caption id="grp-pricing-caption" className="sr-only">
                  Godrej Regal Pavilion configurations, area bands, and indicative pricing
                </caption>
                <thead className="bg-[#F3EFE6] text-[11px] uppercase tracking-[0.14em] text-[#57534E]">
                  <tr>
                    <th className="py-4 px-6 font-semibold">Configuration</th>
                    <th className="py-4 px-6 font-semibold">Area Range</th>
                    <th className="py-4 px-6 font-semibold">Indicative Pricing</th>
                    <th className="py-4 px-6 font-semibold">Portal Reference Notes</th>
                    <th className="py-4 px-6 font-semibold text-right">All-Inclusive Cost Sheet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE8DD] text-sm">
                  {CONFIGURATIONS.map((row) => (
                    <tr key={row.id} className="hover:bg-white transition-colors">
                      <th scope="row" className="py-4 px-6 font-serif text-lg font-medium text-[#161B26]">
                        {row.configuration}
                      </th>
                      <td data-label="Area Range" className="py-4 px-6 text-[#374151] font-medium">
                        {row.areaRange}
                      </td>
                      <td data-label="Indicative Pricing" className="py-4 px-6 font-semibold text-[#161B26]">
                        {row.indicativePrice}
                      </td>
                      <td data-label="Reference Notes" className="py-4 px-6 text-xs text-[#4B5563]">
                        {row.rateNote}
                      </td>
                      <td data-label="Action" className="py-4 px-6 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openPopup(`Get Cost Sheet – ${row.configuration}`)}
                            className="lead-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-xs transition-colors"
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
              <strong className="text-[#8C6418] uppercase tracking-wider font-semibold">Pricing Note: </strong>
              Quoted values are indicative base estimates that vary by floor rise, preferential location charges (PLC), parking, corpus fund, clubhouse charges, and government charges (GST, stamp duty, and registration). Request a tailored all-inclusive cost sheet from Naani Projects.
            </div>
          </div>
        </section>

        {/* SECTION 4: CLUB REGALIA (75,000 sq. ft., G+5) & SPECIFICATIONS */}
        <section id="clubhouse" className="py-16 lg:py-24 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Club Regalia · ~75,000 sq. ft. (G+5)
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26] leading-tight">
                  Palace-Themed Clubhouse &amp; Olympic-Length Infinity Pool
                </h2>
                <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed">
                  Spanning G+5 levels across ~75,000 sq. ft., <em>Club Regalia</em> showcases Royal Nawaab interiors with a rooftop / Olympic-length infinity pool, indoor pool, grand chandelier banquet hall, mini theatre, spa, salon, conference rooms, guest rooms, and in-campus supermarket.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => openPopup("Club Regalia – Request Amenity Brochure")}
                    className="lead-btn px-6 py-3 rounded-full bg-[#161B26] hover:bg-[#242C3D] text-white font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
                  >
                    <Waves className="w-4 h-4 text-[#E5C67E]" />
                    <span>Explore Club Regalia Amenities</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
                {[
                  {
                    title: "Club Regalia (G+5)",
                    sub: "75,000 sq. ft. exterior",
                    src: clubRegaliaImg,
                    alt: "Club Regalia G+5 palace-themed clubhouse exterior at Godrej Regal Pavilion",
                  },
                  {
                    title: "Infinity & Olympic Pool",
                    sub: "Colonnade deck & jali parapet",
                    src: clubInfinityPoolImg,
                    alt: "Godrej Regal Pavilion rooftop Olympic-length infinity swimming pool",
                  },
                  {
                    title: "Royal Banquet Hall",
                    sub: "Chandelier grand event hall",
                    src: clubBanquetImg,
                    alt: "Club Regalia chandelier grand banquet and party hall interior",
                  },
                ].map((card) => (
                  <div
                    key={card.title}
                    onClick={() =>
                      setLightboxData({
                        title: card.title,
                        subtitle: card.sub,
                        src: card.src,
                        alt: card.alt,
                      })
                    }
                    className="rounded-2xl overflow-hidden bg-white border border-[#E5DFD3] shadow-xs cursor-pointer group flex flex-col"
                  >
                    <div className="relative h-56 overflow-hidden">
                      <img
                        src={card.src}
                        alt={card.alt}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute top-3 right-3 p-1.5 rounded-full bg-white/90 text-[#161B26] shadow-sm">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    <div className="p-3.5 border-t border-[#EDE8DD]">
                      <div className="font-serif text-sm font-medium text-[#161B26]">{card.title}</div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">{card.sub}</div>
                    </div>
                  </div>
                ))}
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

        {/* SECTION 5: MASTER PLAN & FLOOR PLANS (Tabbed View + Lightbox) */}
        <section id="floor-plans" className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Master Plan &amp; Vaastu Layouts
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                  Master Plan &amp; Floor Plans
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Master plan and floor plan tabs"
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

        {/* SECTION 6: INTERIOR / DEMO FLAT GALLERY */}
        <section id="interiors" className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Demo Flat &amp; Interior Finishes
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Interior &amp; Demo Residence Views
              </h2>
              <p className="text-sm text-[#4B5563]">
                3.05 m ceiling height, vitrified foyer/living/dining flooring, laminated wooden bedrooms &amp; 2350 mm teak/hardwood main doors.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  title: "Neoclassical Living Room",
                  sub: "3.05 m floor-to-floor height with vitrified marble-look tiles.",
                  hint: "src/assets/godrej-regal-pavilion/demo-living.jpg",
                },
                {
                  title: "Dining & Kitchen Deck",
                  sub: "Seamless living-dining expanse & anti-skid utility access.",
                  hint: "src/assets/godrej-regal-pavilion/demo-dining.jpg",
                },
                {
                  title: "Master Suite",
                  sub: "Laminated wooden flooring & UPVC acoustic glazing.",
                  hint: "src/assets/godrej-regal-pavilion/demo-bedroom.jpg",
                },
                {
                  title: "Garden-Facing Balcony",
                  sub: "Private sit-out overlooking Miyawaki greens & Club Regalia.",
                  hint: "src/assets/godrej-regal-pavilion/demo-balcony.jpg",
                },
              ].map((card) => (
                <EditorialAssetPlaceholder
                  key={card.title}
                  title={card.title}
                  subtitle={card.sub}
                  assetHint={card.hint}
                  aspectClass="h-56 bg-white"
                  actionLabel="Book Demo Flat Tour"
                  onAction={() => openPopup(`Demo Flat Tour – ${card.title}`)}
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
                <Compass className="w-3.5 h-3.5" /> Gaganpahad, Rajendra Nagar · 500077
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Location &amp; Connectivity Highlights
              </h2>
              <p className="text-sm text-[#4B5563]">
                {LOCATION_ADDRESS} — just off NH-44 with ~2.4 km access to ORR &amp; ~10 min drive to RGIA Shamshabad.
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
                title="Godrej Regal Pavilion Gaganpahad Rajendra Nagar Location Map"
                src="https://www.google.com/maps?q=Gaganpahad+Rajendra+Nagar+Hyderabad+500077&output=embed"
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
                Zero-brokerage buyer representation across Rajendra Nagar &amp; Hyderabad growth corridors.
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
              Experience {PROJECT_NAME} in Rajendra Nagar
            </h2>
            <p className="text-sm text-stone-300 max-w-2xl mx-auto leading-relaxed">
              Request live tower inventory, Vaastu floor plans, and a tailored all-inclusive cost sheet with our Hyderabad advisory desk.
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
                TG RERA Registration: <span className="font-mono text-[#8C6418]">{RERA_NUMBER}</span> · Possession Timeline: July 2030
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
              <strong>*Disclaimer:</strong> Prices, area bands, specifications, and unit availability are subject to developer revision (Godrej Properties Limited) and exclude applicable statutory charges (GST, stamp duty, registration), floor rise, PLC, parking, corpus fund, clubhouse charges, and extras unless explicitly specified.
            </p>
          </div>
        </footer>
      </div>

      {/* NATIVE ACCESSIBLE <dialog> LIGHTBOX */}
      <dialog
        ref={lightboxRef}
        aria-labelledby="grp-lightbox-title"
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
        className="grp-lightbox m-auto max-w-4xl w-[calc(100%-2rem)] rounded-2xl border border-[#E5DFD3] bg-[#141923] p-5 sm:p-6 text-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h1 id="grp-lightbox-title" className="text-base sm:text-lg font-medium text-white">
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
