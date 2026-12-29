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
  Dumbbell,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  Handshake,
  Home,
  ImagePlus,
  Laptop,
  Maximize2,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
  ShoppingBag,
  TrainFront,
  Waves,
  X,
} from "lucide-react";

import heroImg from "@/assets/godrej-kukatpally/hero.jpg";
import towerAngleImg from "@/assets/godrej-kukatpally/tower-angle.jpg";
import entranceGateImg from "@/assets/godrej-kukatpally/entrance-gate.jpg";
import milestonesClubImg from "@/assets/godrej-kukatpally/milestones-club.jpg";

const PROJECT_NAME = "Godrej Brooklyn Avenue";
const DEVELOPER_NAME = "Godrej Properties Limited";
const LOCATION_ADDRESS =
  "Survey No. 1009, KPHB Phase 4, Kukatpally, Hyderabad, Telangana 500085";
const RERA_NUMBER = "P02200010981";
const HMDA_APPROVAL = "2189/HMDA/SWBP/2026";
const SITE_VISIT_HOURS = "Mon–Sun, 9:00 AM – 8:00 PM";
const PAGE_URL = "https://www.naani.in/projects/godrej-kukatpally-hyderabad";
const PHONE_NUMBER = "+91 94939 43946";
const PHONE_HREF = "tel:+919493943946";

const DEFAULT_WA_TEXT =
  "Hi Naani team, I'm interested in Godrej Brooklyn Avenue, Kukatpally. Please share the latest availability, floor plans, and all-inclusive cost sheet.";
const buildWaHref = (customText?: string) =>
  `https://wa.me/919493943946?text=${encodeURIComponent(
    customText || DEFAULT_WA_TEXT
  )}`;

interface ConfigRow {
  id: string;
  configuration: string;
  carpetOrSuperArea: string;
  startingPrice: string;
  portalNote: string;
  waSuffix: string;
}

const CONFIGURATIONS: ConfigRow[] = [
  {
    id: "3bhk",
    configuration: "3 BHK",
    carpetOrSuperArea: "1,587 – 1,899 sq. ft.",
    startingPrice: "Starting from ₹2.07 Cr+",
    portalNote: "Indicative portal base quotes around ₹1.98 Cr – ₹2.03 Cr",
    waSuffix: "Specifically looking for 3 BHK (1,587–1,899 sq. ft.) options.",
  },
  {
    id: "3bhk-utility",
    configuration: "3 BHK + Utility",
    carpetOrSuperArea: "~2,200 – 2,214 sq. ft.",
    startingPrice: "Starting from ₹2.61 Cr+",
    portalNote: "Includes dedicated utility / service zone",
    waSuffix: "Specifically looking for 3 BHK + Utility (~2,200–2,214 sq. ft.) options.",
  },
  {
    id: "4bhk",
    configuration: "4 BHK",
    carpetOrSuperArea: "3,200 – 3,261 sq. ft.",
    startingPrice: "Starting from ₹4.01 Cr+",
    portalNote: "Flagship sky residences across 45/46-floor towers",
    waSuffix: "Specifically looking for 4 BHK (3,200–3,261 sq. ft.) options.",
  },
];

const MASTER_AND_PLAN_TABS = [
  {
    id: "master-plan",
    label: "Master Plan",
    title: "7.76 – 7.8 Acre Master Plan · 2 High-Rise Towers (4B + G + 45/46)",
    subtitle:
      "Site layout featuring ~1,428 residences across two 45/46-storey towers, DUMBO-themed Brooklyn-inspired landscape gardens, 20+ outdoor zones, and The Milestones Club (G+7).",
    highlights: [
      "Survey No. 1009, KPHB Phase 4, Kukatpally",
      "HMDA Approval: 2189/HMDA/SWBP/2026",
      "TG RERA Registration: P02200010981 · Possession June 2031",
    ],
    assetSlot: "src/assets/godrej-kukatpally/masterplan-official.jpg",
  },
  {
    id: "3bhk",
    label: "3 BHK",
    title: "3 BHK Floor Plans (1,587 – 1,899 sq. ft.)",
    subtitle:
      "Efficient 3-bedroom residences starting from ₹2.07 Cr+ featuring vitrified living/dining tiles, laminated wooden bedroom flooring, and seamless glass balcony railings.",
    highlights: [
      "Area Band: 1,587 – 1,899 sq. ft.",
      "Starting from ₹2.07 Cr+ (indicative portal quotes ₹1.98–₹2.03 Cr)",
      "Dedicated EV point & smart digital door lock",
    ],
    assetSlot: "src/assets/godrej-kukatpally/floorplan-3bhk.jpg",
  },
  {
    id: "3bhk-utility",
    label: "3 BHK + Utility",
    title: "3 BHK + Utility Floor Plans (~2,200 – 2,214 sq. ft.)",
    subtitle:
      "Spacious family layouts starting from ₹2.61 Cr+ with separate utility balcony, anti-skid bath/utility tiles, and elevated dining zones.",
    highlights: [
      "Area Band: ~2,200 – 2,214 sq. ft.",
      "Starting from ₹2.61 Cr+",
      "8-ft main entrance door & UPVC sliding windows",
    ],
    assetSlot: "src/assets/godrej-kukatpally/floorplan-3bhk-utility.jpg",
  },
  {
    id: "4bhk",
    label: "4 BHK",
    title: "4 BHK Floor Plans (3,200 – 3,261 sq. ft.)",
    subtitle:
      "Expansive 4-bedroom luxury residences starting from ₹4.01 Cr+ engineered for panoramic West Hyderabad skyline vistas.",
    highlights: [
      "Area Band: 3,200 – 3,261 sq. ft.",
      "Starting from ₹4.01 Cr+",
      "Smart water metering & private EV bay",
    ],
    assetSlot: "src/assets/godrej-kukatpally/floorplan-4bhk.jpg",
  },
];

const AMENITY_CATEGORIES = [
  {
    title: "Club & Sports",
    icon: Dumbbell,
    items: [
      "The Milestones Club (~72,000–75,000 sq. ft., G+7)",
      "Rooftop infinity pool & leisure deck",
      "Spa, salon, jacuzzi & dance studio",
      "Pickleball, paddle & squash courts",
      "Indoor games arena & creche / daycare",
    ],
  },
  {
    title: "Work & Landscape",
    icon: Laptop,
    items: [
      "Co-working hub with outdoor working pods",
      "DUMBO-themed Brooklyn-inspired landscape gardens",
      "20+ curated outdoor lifestyle zones",
      "25+ multi-level clubhouse experiences",
    ],
  },
  {
    title: "Smart & EV Features",
    icon: Car,
    items: [
      "Dedicated EV charging point per apartment",
      "Digital main-door locks",
      "Smart apartment water meters",
      "Seamless toughened glass balcony railings",
    ],
  },
  {
    title: "Interior Specifications",
    icon: Home,
    items: [
      "Premium vitrified tiles in living & dining",
      "Laminated wooden flooring in bedrooms",
      "Anti-skid ceramic tiles in bathrooms & utility",
      "8-ft grand main door & UPVC sliding windows",
    ],
  },
];

const CONNECTIVITY_CATEGORIES = [
  {
    title: "Transit & Rail",
    icon: TrainFront,
    items: [
      { label: "Kukatpally / KPHB Colony Metro (Red Line)", time: "~8 mins" },
      { label: "Bharatnagar Railway Station", time: "~10 mins" },
      { label: "Lingampally Railway Station", time: "~18 mins" },
    ],
  },
  {
    title: "Major IT Hubs",
    icon: Building2,
    items: [
      { label: "HITEC City (~3.7 km straight-line)", time: "~5–10 mins" },
      { label: "Gachibowli IT Corridor", time: "~10 mins" },
      { label: "Financial District", time: "~16 mins" },
    ],
  },
  {
    title: "Retail & Healthcare",
    icon: ShoppingBag,
    items: [
      { label: "Nexus Hyderabad Mall", time: "~6 mins" },
      { label: "LuLu Mall Hyderabad", time: "~9 mins" },
      { label: "Inorbit Mall Cyberabad", time: "~14 mins" },
      { label: "Sree Manju, NextGen & Pace Hospitals", time: "~4–10 mins" },
    ],
  },
  {
    title: "Education & Schools",
    icon: GraduationCap,
    items: [
      { label: "Birla Open Minds Pre School", time: "~4 mins" },
      { label: "CGR International School", time: "~11 mins" },
    ],
  },
];

const NAANI_TRUST_PILLARS = [
  {
    icon: Scale,
    title: "Unbiased Project Comparisons",
    desc: "Objective side-by-side reviews across KPHB, Kukatpally, Kondapur & Neopolis.",
  },
  {
    icon: Calendar,
    title: "Guided Site Visits",
    desc: `Private experience-center & site tours scheduled ${SITE_VISIT_HOURS}.`,
  },
  {
    icon: Handshake,
    title: "Price Negotiation Support",
    desc: "Guidance on tower bands, floor-rise slabs, PLC & builder payment schedules.",
  },
  {
    icon: FileCheck2,
    title: "RERA & HMDA Verification",
    desc: `Verification covering TG RERA (${RERA_NUMBER}) & HMDA (${HMDA_APPROVAL}).`,
  },
  {
    icon: Award,
    title: "Home Loan Assistance",
    desc: "Fast-track bank sanction coordination and comparative rate support.",
  },
  {
    icon: BadgeCheck,
    title: "After-Sales Support",
    desc: "Dedicated relationship support from allotment through June 2031 handover.",
  },
];

const FAQS = [
  {
    q: "What is the TG RERA number for Godrej Brooklyn Avenue?",
    a: `Godrej Brooklyn Avenue is registered under Telangana RERA ID ${RERA_NUMBER}, with HMDA building approval ${HMDA_APPROVAL}. Buyers can cross-check registration details on the official TG RERA portal.`,
  },
  {
    q: "What is the possession date?",
    a: "The project possession timeline is scheduled for June 2031 across the two 4B + G + 45/46-floor high-rise towers.",
  },
  {
    q: "What configurations and starting prices are available?",
    a: "Residences are planned across 3 BHK (1,587–1,899 sq. ft.) starting from ₹2.07 Cr+ (indicative portal base quotes around ₹1.98 Cr–₹2.03 Cr), 3 BHK + Utility (~2,200–2,214 sq. ft.) starting from ₹2.61 Cr+, and 4 BHK (3,200–3,261 sq. ft.) starting from ₹4.01 Cr+. Final cost varies by floor rise, PLC, clubhouse charges, and statutory taxes.",
  },
  {
    q: "How far is it from HITEC City and the Metro?",
    a: "Located at Survey No. 1009, KPHB Phase 4, Kukatpally, the project is ~5–10 mins from HITEC City (~3.7 km straight-line), ~8 mins from Kukatpally / KPHB Colony Metro Station (Red Line), ~10 mins from Gachibowli, and ~16 mins from Financial District.",
  },
  {
    q: "What is the clubhouse size?",
    a: "The project features The Milestones Club — a signature G+7 clubhouse spanning approximately 72,000 – 75,000 sq. ft. with a rooftop infinity pool, co-working hub, spa, salon, jacuzzi, indoor games, and multi-sport courts.",
  },
];

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "RealEstateListing",
      name: "Godrej Brooklyn Avenue, KPHB Phase 4, Kukatpally, Hyderabad",
      description:
        "Godrej Brooklyn Avenue by Godrej Properties at Survey No. 1009, KPHB Phase 4, Kukatpally, Hyderabad. ~7.76–7.8 acres, 2 high-rise towers (4B+G+45/46 floors), ~1,428 units in 3 BHK, 3 BHK + Utility & 4 BHK formats starting ₹2.07 Cr+, possession June 2031, ~72,000–75,000 sq. ft. Milestones Club, TG RERA P02200010981.",
      url: PAGE_URL,
      image: heroImg,
      datePosted: "2026-12-29",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Survey No. 1009, KPHB Phase 4, Kukatpally",
        addressLocality: "Hyderabad",
        addressRegion: "Telangana",
        postalCode: "500085",
        addressCountry: "IN",
      },
      offers: {
        "@type": "Offer",
        priceCurrency: "INR",
        price: "20700000",
        url: PAGE_URL,
      },
    },
    {
      "@type": "Residence",
      name: PROJECT_NAME,
      url: PAGE_URL,
      description:
        "Luxury high-rise apartments in KPHB Phase 4, Kukatpally by Godrej Properties Limited featuring DUMBO-themed landscape gardens, The Milestones Club (G+7), and EV-ready parking.",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Survey No. 1009, KPHB Phase 4, Kukatpally",
        addressLocality: "Hyderabad",
        addressRegion: "Telangana",
        postalCode: "500085",
        addressCountry: "IN",
      },
      amenityFeature: [
        "The Milestones Club (72,000–75,000 sq. ft., G+7)",
        "Rooftop Infinity Pool",
        "Co-Working Hub with Outdoor Pods",
        "DUMBO-Themed Brooklyn Landscape Gardens",
        "Dedicated EV Charging Point per Apartment",
        "Pickleball, Paddle & Squash Courts",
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

const AssetPlaceholderCard: React.FC<EditorialPlaceholderProps> = ({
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

export default function GodrejKukatpallyPage() {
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

  useEffect(() => {
    const key = "timed_popup_godrej_kukatpally";
    if (sessionStorage.getItem(key)) return;
    const t = setTimeout(() => {
      openPopup("Auto Popup – Godrej Brooklyn Avenue");
      sessionStorage.setItem(key, "done");
    }, 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const key = "exit_popup_godrej_kukatpally";
    if (sessionStorage.getItem(key)) return;
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "done");
        openPopup("Exit Intent – Send Cost Sheet");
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
        title="Godrej Brooklyn Avenue Kukatpally | Price, Floor Plans, RERA & Brochure | Naani"
        description="Explore Godrej Brooklyn Avenue at KPHB Phase 4, Kukatpally by Godrej Properties. 3 & 4 BHK residences from ₹2.07 Cr+, possession June 2031, ~72,000–75,000 sq. ft. Milestones Club, TG RERA P02200010981."
        canonicalUrl={PAGE_URL}
        keywords="Godrej Brooklyn Avenue, Godrej Brooklyn Avenue Kukatpally, Godrej Kukatpally Hyderabad, KPHB Phase 4 luxury apartments, TG RERA P02200010981, 3 BHK Kukatpally, 4 BHK Kukatpally"
        ogImage={heroImg}
        structuredData={structuredData}
      />

      <style>{`
        .gba-lightbox:modal {
          overscroll-behavior: contain;
        }
        .gba-lightbox::backdrop {
          background: rgba(15, 20, 30, 0.85);
          backdrop-filter: blur(6px);
          overflow: hidden;
          overscroll-behavior: contain;
        }
        .gba-table-wrap {
          overflow-x: auto;
          container-type: inline-size;
        }
        @container (width < 640px) {
          .gba-pricing-table, .gba-pricing-table thead, .gba-pricing-table tbody, .gba-pricing-table tr, .gba-pricing-table th, .gba-pricing-table td {
            display: block;
          }
          .gba-pricing-table thead {
            display: none;
          }
          .gba-pricing-table tr {
            margin-block-end: 0.875rem;
            border: 1px solid #E5DFD3;
            border-radius: 0.875rem;
            padding: 0.875rem 1rem;
            background: #FFFFFF;
          }
          .gba-pricing-table td {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 0.75rem;
            padding-block: 0.45rem;
            border: none;
            text-align: right;
          }
          .gba-pricing-table td::before {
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
        {/* FULL-BLEED HERO */}
        <section className="relative">
          <div className="relative min-h-[560px] lg:min-h-[620px] flex items-end overflow-hidden bg-[#141923]">
            <img
              src={heroImg}
              alt="Godrej Brooklyn Avenue KPHB Phase 4 Kukatpally exterior tower elevation at dusk"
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
                  <Link to="/projects-in-kukatpally" className="hover:text-white transition-colors">
                    Kukatpally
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
                  New Launch / Under Construction · {DEVELOPER_NAME} · HMDA {HMDA_APPROVAL}
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium text-white tracking-tight leading-[1.08]">
                  {PROJECT_NAME}
                  <span className="block text-2xl sm:text-3xl lg:text-4xl text-[#E5C67E] font-normal mt-1">
                    KPHB Phase 4, Kukatpally
                  </span>
                </h1>
                <p className="text-sm sm:text-base text-stone-200 font-light leading-relaxed max-w-2xl">
                  Brooklyn-inspired high-rise living at <strong className="font-medium text-white">{LOCATION_ADDRESS}</strong> — spanning ~7.76–7.8 acres with 2 Iconic Towers (4B + G + 45/46 Floors), ~1,428 residences in{" "}
                  <strong className="font-medium text-white">3 BHK, 3 BHK + Utility &amp; 4 BHK</strong> layouts, and the 72,000–75,000 sq. ft.{" "}
                  <strong className="font-medium text-white">The Milestones Club</strong>.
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
                  Starting Base Price
                </div>
                <div className="font-serif text-base sm:text-lg lg:text-[18px] xl:text-[19px] text-[#161B26] mt-1 font-medium whitespace-nowrap">
                  ₹2.07 Cr+ – ₹4.01 Cr+
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">3 BHK, 3BHK+Util &amp; 4 BHK</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Land Area &amp; Towers
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  ~7.76–7.8 Acres
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">2 Towers · 4B+G+45/46 Floors</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Total Residences
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  ~1,428 Homes
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">{SITE_VISIT_HOURS}</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  The Milestones Club
                </div>
                <div className="font-serif text-lg sm:text-xl text-[#161B26] mt-1 font-medium">
                  ~72k–75k sq. ft.
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">G+7 Clubhouse &amp; Pool</div>
              </div>

              <div className="col-span-2 md:col-span-1 p-5 sm:p-6 flex flex-col justify-between bg-[#FAF8F4] rounded-b-2xl md:rounded-b-none md:rounded-r-2xl">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                    Possession &amp; RERA
                  </div>
                  <div className="text-sm font-semibold text-[#161B26] mt-1">June 2031</div>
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

        {/* SECTION 2: PROJECT GALLERY */}
        <section id="gallery" className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Architecture &amp; Outdoor Living
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                  Project Gallery &amp; Brooklyn-Inspired Grounds
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openPopup("Gallery – Request Project Media Kit")}
                className="px-5 py-2.5 rounded-full bg-white border border-[#E5DFD3] hover:border-[#C99A3B] text-xs font-semibold text-[#161B26] inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#8C6418]" />
                <span>Request Full Media Gallery</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  title: "Exterior Elevation",
                  sub: "45/46-Floor High-Rise Towers",
                  src: heroImg,
                  alt: "Godrej Brooklyn Avenue dual high-rise towers exterior elevation in Kukatpally",
                },
                {
                  title: "Tower Architecture",
                  sub: "Angled Facade & Balconies",
                  src: towerAngleImg,
                  alt: "Godrej Brooklyn Avenue angled high-rise facade elevation in Kukatpally",
                },
                {
                  title: "Grand Entrance",
                  sub: "Signature Avenue & Gateway",
                  src: entranceGateImg,
                  alt: "Godrej Brooklyn Avenue main entrance gate and tree-lined approach road",
                },
              ].map((card) => (
                <div
                  key={card.title}
                  onClick={() =>
                    setLightboxData({
                      title: `${PROJECT_NAME} — ${card.title}`,
                      subtitle: card.sub,
                      src: card.src,
                      alt: card.alt,
                    })
                  }
                  className="rounded-2xl overflow-hidden bg-white border border-[#E5DFD3] shadow-xs cursor-pointer group flex flex-col"
                >
                  <div className="relative h-60 overflow-hidden">
                    <img
                      src={card.src}
                      alt={card.alt}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute top-3 right-3 p-2 rounded-full bg-white/90 text-[#161B26] shadow-sm">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div className="p-4 border-t border-[#EDE8DD]">
                    <div className="font-serif text-base font-medium text-[#161B26]">{card.title}</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">{card.sub}</div>
                  </div>
                </div>
              ))}

              <AssetPlaceholderCard
                title="DUMBO Courtyard & Night View"
                subtitle="20+ Brooklyn-inspired landscape gardens & night lighting renders."
                assetHint="src/assets/godrej-kukatpally/dumbo-courtyard.jpg"
                aspectClass="min-h-[300px] bg-white"
                onAction={() => openPopup("Gallery – Request Landscape Renders")}
              />
            </div>
          </div>
        </section>

        {/* SECTION 3: CONFIGURATIONS & INDICATIVE PRICING TABLE */}
        <section id="pricing" className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="max-w-3xl space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Residences &amp; Price Matrix
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Configurations &amp; Indicative Pricing
              </h2>
              <p className="text-sm text-[#4B5563]">
                Compare residence bands across 3 BHK, 3 BHK + Utility, and 4 BHK layouts. Each row links directly to an all-inclusive cost sheet request.
              </p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="gba-pricing-caption"
              className="gba-table-wrap rounded-2xl border border-[#E5DFD3] bg-[#FAF8F4]/50"
            >
              <table className="gba-pricing-table w-full text-left border-collapse">
                <caption id="gba-pricing-caption" className="sr-only">
                  Godrej Brooklyn Avenue configurations, area bands, and indicative pricing
                </caption>
                <thead className="bg-[#F3EFE6] text-[11px] uppercase tracking-[0.14em] text-[#57534E]">
                  <tr>
                    <th className="py-4 px-6 font-semibold">Configuration</th>
                    <th className="py-4 px-6 font-semibold">Area Range</th>
                    <th className="py-4 px-6 font-semibold">Indicative Starting Price</th>
                    <th className="py-4 px-6 font-semibold">Price Notes</th>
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
                        {row.carpetOrSuperArea}
                      </td>
                      <td data-label="Indicative Price" className="py-4 px-6 font-semibold text-[#161B26]">
                        {row.startingPrice}
                      </td>
                      <td data-label="Price Notes" className="py-4 px-6 text-xs text-[#4B5563]">
                        {row.portalNote}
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
              Final unit pricing varies by floor rise, preferential location charges (PLC), clubhouse charges, and government charges (GST, stamp duty, and registration). Request an itemized cost sheet tailored to your preferred floor band.
            </div>
          </div>
        </section>

        {/* SECTION 4: THE MILESTONES CLUB (G+7) & AMENITIES */}
        <section id="clubhouse" className="py-16 lg:py-24 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  The Milestones Club · G+7 Levels
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26] leading-tight">
                  ~72,000 – 75,000 Sq. Ft. Clubhouse &amp; Rooftop Infinity Pool
                </h2>
                <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed">
                  Spread across G+7 levels, <em>The Milestones Club</em> anchors community life with 25+ indoor clubhouse facilities and 20+ outdoor recreation zones — spanning a rooftop infinity pool, co-working hub with outdoor working pods, spa, salon, jacuzzi, dance studio, and multi-sport courts.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => openPopup("Clubhouse – Download Amenity Brochure")}
                    className="lead-btn px-6 py-3 rounded-full bg-[#161B26] hover:bg-[#242C3D] text-white font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
                  >
                    <Waves className="w-4 h-4 text-[#E5C67E]" />
                    <span>Explore Club Amenities</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div
                  onClick={() =>
                    setLightboxData({
                      title: "The Milestones Club (G+7 Levels)",
                      subtitle: "~72,000 – 75,000 sq. ft. signature clubhouse with wellness, spa, salon & co-working hub",
                      src: milestonesClubImg,
                      alt: "The Milestones Club G+7 architectural facade at Godrej Brooklyn Avenue Kukatpally",
                    })
                  }
                  className="rounded-2xl overflow-hidden bg-white border border-[#E5DFD3] shadow-xs cursor-pointer group flex flex-col"
                >
                  <div className="relative h-56 overflow-hidden">
                    <img
                      src={milestonesClubImg}
                      alt="The Milestones Club G+7 luxury clubhouse exterior at Godrej Brooklyn Avenue"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute top-3 right-3 p-1.5 rounded-full bg-white/90 text-[#161B26] shadow-sm">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div className="p-4 border-t border-[#EDE8DD]">
                    <div className="font-serif text-base font-medium text-[#161B26]">The Milestones Club</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">G+7 Clubhouse · ~72,000–75,000 sq. ft.</div>
                  </div>
                </div>

                <AssetPlaceholderCard
                  title="Rooftop Infinity Pool & Sky Deck"
                  subtitle="Elevated lap & leisure pool overlooking KPHB skyline."
                  assetHint="src/assets/godrej-kukatpally/rooftop-infinity-pool.jpg"
                  aspectClass="min-h-[296px] bg-white"
                  onAction={() => openPopup("Infinity Pool Visual – Request Brochure")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {AMENITY_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <div
                    key={cat.title}
                    className="rounded-2xl border border-[#E5DFD3] bg-white p-6 space-y-4"
                  >
                    <div className="flex items-center gap-2.5 text-[#8C6418] border-b border-[#F0ECE2] pb-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-[#161B26]">
                        {cat.title}
                      </h3>
                    </div>
                    <ul className="space-y-2.5 text-sm text-[#374151]">
                      {cat.items.map((item) => (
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
                  Master Plan &amp; Residence Layouts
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
                  <AssetPlaceholderCard
                    title={`${activePlan.label} Architectural Plan Slot`}
                    subtitle="Click to zoom layout specifications or request the official developer floor plan PDF."
                    assetHint={activePlan.assetSlot}
                    aspectClass="min-h-[300px] bg-white"
                    actionLabel="Download Official Floor Plans PDF"
                    onAction={() => openPopup(`Floor Plans Tab – ${activePlan.label}`)}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <h3 className="font-serif text-2xl font-medium text-[#161B26]">{activePlan.title}</h3>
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

        {/* SECTION 6: INTERIOR / MODEL FLAT GALLERY */}
        <section id="interiors" className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Model Flat &amp; Interior Finishes
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Interior &amp; Model Residence Views
              </h2>
              <p className="text-sm text-[#4B5563]">
                Vitrified living/dining flooring, laminated wooden bedrooms, 8-ft main doors, UPVC windows &amp; glass balcony railings.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  title: "Living Area View",
                  sub: "Expansive vitrified living deck & 8-ft main door arrival.",
                  hint: "src/assets/godrej-kukatpally/interior-living.jpg",
                },
                {
                  title: "Dining & Kitchen Zone",
                  sub: "Open entertainment dining layout with utility access.",
                  hint: "src/assets/godrej-kukatpally/interior-dining.jpg",
                },
                {
                  title: "Master Bedroom Suite",
                  sub: "Laminated wooden flooring & UPVC acoustic glazing.",
                  hint: "src/assets/godrej-kukatpally/interior-bedroom.jpg",
                },
                {
                  title: "Sky Balcony Panorama",
                  sub: "Seamless glass balcony railings overlooking DUMBO greens.",
                  hint: "src/assets/godrej-kukatpally/interior-balcony.jpg",
                },
              ].map((card) => (
                <AssetPlaceholderCard
                  key={card.title}
                  title={card.title}
                  subtitle={card.sub}
                  assetHint={card.hint}
                  aspectClass="h-56 bg-white"
                  actionLabel="Request Sample Flat Tour"
                  onAction={() => openPopup(`Model Flat Tour – ${card.title}`)}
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
                <Compass className="w-3.5 h-3.5" /> KPHB Phase 4, Kukatpally · 500085
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Location &amp; Connectivity Timeline
              </h2>
              <p className="text-sm text-[#4B5563]">
                {LOCATION_ADDRESS} — direct Red Line Metro &amp; IT corridor access.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {CONNECTIVITY_CATEGORIES.map((group) => {
                const Icon = group.icon;
                return (
                  <div
                    key={group.title}
                    className="rounded-2xl border border-[#E5DFD3] bg-[#FAF8F4] p-5 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-[#8C6418] font-semibold text-xs uppercase tracking-wider">
                      <Icon className="w-4 h-4" />
                      <span>{group.title}</span>
                    </div>
                    <div className="divide-y divide-[#E5DFD3]">
                      {group.items.map((item) => (
                        <div
                          key={item.label}
                          className="py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-[#374151]">{item.label}</span>
                          <span className="font-semibold text-[#161B26] shrink-0">{item.time}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#E5DFD3] shadow-sm bg-[#FAF8F4]">
              <iframe
                title="Godrej Brooklyn Avenue KPHB Phase 4 Kukatpally Location Map"
                src="https://www.google.com/maps?q=Survey+No+1009+KPHB+Phase+4+Kukatpally+Hyderabad+500085&output=embed"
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
                Dedicated Hyderabad real estate guidance with zero buyer brokerage, complete paperwork clarity, and direct developer coordination.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {NAANI_TRUST_PILLARS.map((pillar) => {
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
                Project Clarifications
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

        {/* SECTION 10: WARM ARCHITECTURAL CHARCOAL CTA CONTRAST */}
        <section className="py-16 lg:py-20 bg-[#161B26] text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-8 text-center space-y-6">
            <span className="text-xs uppercase tracking-[0.2em] text-[#E5C67E] font-semibold">
              Site Visits Open: {SITE_VISIT_HOURS}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-white">
              Book a Private Tour of {PROJECT_NAME}
            </h2>
            <p className="text-sm text-stone-300 max-w-2xl mx-auto leading-relaxed">
              Receive the latest floor availability, unit-wise all-inclusive cost sheets, and RERA/HMDA document verification from Naani Projects.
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

        {/* SUBTLE RERA & PRICING DISCLAIMER */}
        <footer className="py-6 bg-[#F3EFE6] text-[#57534E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 text-[11px] leading-relaxed space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[#161B26] font-semibold">
              <span>
                TG RERA Registration: <span className="font-mono text-[#8C6418]">{RERA_NUMBER}</span> · HMDA Permit:{" "}
                <span className="font-mono text-[#8C6418]">{HMDA_APPROVAL}</span>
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
              <strong>*Disclaimer:</strong> All prices, configurations, areas, floor plans, specifications, and availability are indicative and subject to revision by the developer (Godrej Properties Limited). Quoted starting prices exclude floor-rise charges, preferential location charges (PLC), clubhouse &amp; maintenance deposits, GST, stamp duty, and registration charges unless explicitly specified in the official developer cost sheet.
            </p>
          </div>
        </footer>
      </div>

      {/* NATIVE ACCESSIBLE <dialog> LIGHTBOX */}
      <dialog
        ref={lightboxRef}
        aria-labelledby="gba-lightbox-title"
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
        className="gba-lightbox m-auto max-w-4xl w-[calc(100%-2rem)] rounded-2xl border border-[#E5DFD3] bg-[#141923] p-5 sm:p-6 text-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h1 id="gba-lightbox-title" className="text-base sm:text-lg font-medium text-white">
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
