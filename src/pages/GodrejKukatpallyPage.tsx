import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import LeadCapturePopup from "@/components/LeadCapturePopup";
import ScrollTriggerPopup from "@/components/ScrollTriggerPopup";
import { Button } from "@/components/ui/button";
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
  CheckCircle2,
  Clock,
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
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Trees,
  Waves,
  X,
} from "lucide-react";

// Uploaded Godrej Brooklyn Avenue project images mapped to their designated slots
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
  `https://wa.me/919493943946?text=${encodeURIComponent(customText || DEFAULT_WA_TEXT)}`;

interface ConfigRow {
  id: string;
  configuration: string;
  carpetOrSuperArea: string;
  startingPrice: string;
  portalNote: string;
  layoutHighlights: string[];
  waSuffix: string;
}

const CONFIGURATIONS: ConfigRow[] = [
  {
    id: "3bhk",
    configuration: "3 BHK",
    carpetOrSuperArea: "1,587 – 1,899 sq. ft.",
    startingPrice: "Starting from ₹2.07 Cr+",
    portalNote: "Indicative portal base quotes around ₹1.98 Cr – ₹2.03 Cr",
    layoutHighlights: [
      "Well-proportioned living & dining deck with seamless glass railing",
      "Cross-ventilated bedrooms with laminated wooden flooring",
      "8-ft designer main door, UPVC sliding windows & digital lock",
    ],
    waSuffix: "Specifically looking for 3 BHK (1,587–1,899 sq. ft.) options.",
  },
  {
    id: "3bhk-utility",
    configuration: "3 BHK + Utility",
    carpetOrSuperArea: "~2,200 – 2,214 sq. ft.",
    startingPrice: "Starting from ₹2.61 Cr+",
    portalNote: "Includes dedicated utility / service zone",
    layoutHighlights: [
      "Dedicated utility balcony with anti-skid ceramic flooring",
      "Expanded kitchen-dining flow ideal for growing families",
      "Dedicated EV charging point allocation & smart water meter",
    ],
    waSuffix: "Specifically looking for 3 BHK + Utility (~2,200–2,214 sq. ft.) options.",
  },
  {
    id: "4bhk",
    configuration: "4 BHK",
    carpetOrSuperArea: "3,200 – 3,261 sq. ft.",
    startingPrice: "Starting from ₹4.01 Cr+",
    portalNote: "Flagship sky residences across 45/46-floor towers",
    layoutHighlights: [
      "Expansive corner sky-living & dual entertaining lounges",
      "Generous master suite, walk-in space & skyline glass balcony",
      "Priority high-floor orientation options overlooking courtyard",
    ],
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
      "TG RERA Registration: P02200010981",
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
    title: "Major IT & Employment Hubs",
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
    desc: "Objective side-by-side reviews across KPHB, Kukatpally, Kondapur & Neopolis inventory.",
  },
  {
    icon: Calendar,
    title: "Guided Site Visits",
    desc: `Private experience-center & site tours scheduled ${SITE_VISIT_HOURS}.`,
  },
  {
    icon: Handshake,
    title: "Price Negotiation Support",
    desc: "Direct guidance on tower bands, floor-rise slabs, PLC & builder payment schedules.",
  },
  {
    icon: FileCheck2,
    title: "RERA & HMDA Verification",
    desc: `Verification assistance covering TG RERA (${RERA_NUMBER}) & HMDA (${HMDA_APPROVAL}).`,
  },
  {
    icon: Award,
    title: "Home Loan & Financial Aid",
    desc: "Fast-track bank sanction coordination and comparative rate assistance.",
  },
  {
    icon: BadgeCheck,
    title: "After-Sales Support",
    desc: "Dedicated relationship support from allotment through handover in June 2031.",
  },
];

const FAQS = [
  {
    q: "What is the TG RERA number for Godrej Brooklyn Avenue?",
    a: `Godrej Brooklyn Avenue is registered under Telangana RERA ID ${RERA_NUMBER}, with HMDA building approval ${HMDA_APPROVAL}. Buyers can cross-check registration details on the official TG RERA portal.`,
  },
  {
    q: "What is the expected possession date for Godrej Brooklyn Avenue?",
    a: "The project possession timeline is scheduled for June 2031 across the two 4B + G + 45/46-floor high-rise towers.",
  },
  {
    q: "What configurations and starting prices are available?",
    a: "Residences are planned across 3 BHK (1,587–1,899 sq. ft.) starting from ₹2.07 Cr+ (indicative portal base quotes around ₹1.98 Cr–₹2.03 Cr), 3 BHK + Utility (~2,200–2,214 sq. ft.) starting from ₹2.61 Cr+, and 4 BHK (3,200–3,261 sq. ft.) starting from ₹4.01 Cr+. Final cost varies by floor rise, PLC, clubhouse charges, and statutory taxes.",
  },
  {
    q: "How far is Godrej Brooklyn Avenue from HITEC City and the Metro?",
    a: "Located at Survey No. 1009, KPHB Phase 4, Kukatpally, the project is ~5–10 mins from HITEC City (~3.7 km straight-line), ~8 mins from Kukatpally / KPHB Colony Metro Station (Red Line), ~10 mins from Gachibowli, and ~16 mins from Financial District.",
  },
  {
    q: "What is the clubhouse size at Godrej Brooklyn Avenue?",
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

interface PlaceholderCardProps {
  title: string;
  subtitle: string;
  assetHint?: string;
  aspectClass?: string;
  onAction: () => void;
  actionLabel?: string;
}

const AssetPlaceholderCard: React.FC<PlaceholderCardProps> = ({
  title,
  subtitle,
  assetHint,
  aspectClass = "h-64",
  onAction,
  actionLabel = "Request Official Visual",
}) => (
  <div
    className={`rounded-2xl border border-dashed border-amber-500/35 bg-gradient-to-br from-slate-900/90 via-[#0d1424] to-slate-950 p-6 flex flex-col items-center justify-center text-center gap-3 ${aspectClass}`}
  >
    <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
      <ImagePlus className="w-5 h-5" />
    </div>
    <div className="space-y-1 max-w-sm">
      <h4 className="text-sm sm:text-base font-bold text-white">{title}</h4>
      <p className="text-xs text-slate-400 leading-relaxed">{subtitle}</p>
      {assetHint && (
        <p className="text-[10px] font-mono text-slate-500 pt-1">Asset Slot: {assetHint}</p>
      )}
    </div>
    <button
      type="button"
      onClick={onAction}
      className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-300 text-xs font-semibold border border-amber-500/30 transition-colors"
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

  // Preserve timed 8s popup + exit intent popup + scroll trigger popup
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

      {/* Responsive table & native <dialog> styles (Modern Web Guidance) */}
      <style>{`
        .gba-lightbox:modal {
          overscroll-behavior: contain;
        }
        .gba-lightbox::backdrop {
          background: rgba(5, 8, 15, 0.88);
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
            margin-block-end: 1rem;
            border: 1px solid rgba(245, 158, 11, 0.25);
            border-radius: 0.875rem;
            padding: 0.875rem 1rem;
            background: rgba(15, 23, 42, 0.75);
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
            color: #94a3b8;
            font-weight: 600;
            text-align: left;
          }
        }
      `}</style>

      <div className="min-h-screen bg-[#070b14] text-slate-100 font-sans pt-20 selection:bg-amber-500/30 selection:text-amber-200">
        {/* TOP STICKY BAR — Breadcrumbs & RERA Copy */}
        <section className="border-b border-slate-800/80 bg-[#090e1c]/90 backdrop-blur-md sticky top-[72px] z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-slate-400 flex-wrap">
              <Link to="/" className="hover:text-amber-400 transition-colors">
                Home
              </Link>
              <span>/</span>
              <Link to="/projects" className="hover:text-amber-400 transition-colors">
                Projects
              </Link>
              <span>/</span>
              <Link to="/projects-in-kukatpally" className="hover:text-amber-400 transition-colors">
                Kukatpally
              </Link>
              <span>/</span>
              <span className="text-amber-400 font-semibold">{PROJECT_NAME}</span>
            </nav>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCopyRera}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/30 font-mono text-[11px] transition-colors"
                title="Copy TG RERA Registration Number"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>TG RERA: {RERA_NUMBER}</span>
                {copiedRera ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400" />
                )}
              </button>
              <Button
                size="sm"
                onClick={() => openPopup("Sticky Bar – Schedule Site Visit")}
                className="h-7 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-full"
              >
                Schedule Site Visit
              </Button>
            </div>
          </div>
        </section>

        {/* SECTION 1: HERO BANNER + QUICK SNAPSHOT */}
        <section className="relative min-h-[78vh] flex items-end overflow-hidden border-b border-slate-800/80">
          <img
            src={heroImg}
            alt="Godrej Brooklyn Avenue KPHB Phase 4 Kukatpally exterior tower elevation at dusk"
            className="absolute inset-0 w-full h-full object-cover object-center"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070b14] via-[#070b14]/75 to-black/50" />

          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
            <div className="max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  New Launch / Under Construction · {DEVELOPER_NAME}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  HMDA: {HMDA_APPROVAL}
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-tight">
                {PROJECT_NAME}{" "}
                <span className="block sm:inline text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-amber-500">
                  KPHB Phase 4, Kukatpally
                </span>
              </h1>

              <p className="text-sm sm:text-lg text-slate-200 max-w-3xl leading-relaxed">
                Brooklyn-inspired high-rise living at{" "}
                <strong className="text-white">{LOCATION_ADDRESS}</strong> — spanning ~7.76–7.8 acres with{" "}
                <strong className="text-white">2 Iconic Towers (4B + G + 45/46 Floors)</strong>, ~1,428 residences in{" "}
                <strong className="text-amber-300">3 BHK, 3 BHK + Utility &amp; 4 BHK</strong> layouts, and the 72,000–75,000 sq. ft.{" "}
                <strong className="text-white">The Milestones Club</strong>.
              </p>

              {/* Prominent CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="lg"
                  onClick={() => openPopup("Hero – Schedule Site Visit")}
                  className="lead-btn bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold h-12 px-6 rounded-xl shadow-lg shadow-amber-500/20"
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Schedule Site Visit
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => openPopup("Hero – Download Brochure & Cost Sheet")}
                  className="lead-btn border-amber-500/50 bg-slate-900/80 hover:bg-slate-800 text-amber-300 font-bold h-12 px-6 rounded-xl"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Brochure &amp; Cost Sheet
                </Button>
                <a
                  href={buildWaHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whatsapp-btn inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold h-12 px-6 rounded-xl shadow-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Enquiry
                </a>
              </div>
            </div>

            {/* Quick Snapshot Strip (All Required Parameters) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 pt-2">
              {[
                { label: "Land Area", value: "~7.76 – 7.8 Acres" },
                { label: "Towers & Floors", value: "2 Towers · 4B+G+45/46" },
                { label: "Total Units", value: "~1,428 Residences" },
                { label: "Configurations", value: "3 BHK, 3BHK+Util, 4 BHK" },
                { label: "Possession Timeline", value: "June 2031" },
                { label: "The Milestones Club", value: "~72k–75k sq. ft. (G+7)" },
                { label: "TG RERA No.", value: RERA_NUMBER },
                { label: "HMDA Approval", value: HMDA_APPROVAL },
                { label: "Site Visit Hours", value: SITE_VISIT_HOURS },
                { label: "Starting Base Price", value: "₹2.07 Cr+ (3 BHK)" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-slate-900/85 backdrop-blur-md border border-slate-800 p-3.5"
                >
                  <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                    {stat.label}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white mt-1 break-words">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 2: PROJECT GALLERY (Hero Exterior + Clean Uploadable Placeholder Cards) */}
        <section id="gallery" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Architecture &amp; Outdoor Living
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  Project Gallery &amp; Brooklyn-Inspired Grounds
                </h2>
              </div>
              <Button
                variant="outline"
                onClick={() => openPopup("Gallery – Request Project Media Kit")}
                className="border-amber-500/40 text-amber-300 hover:bg-amber-500/10 text-xs"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" /> Request Full Media Gallery
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Slot 2A: Exterior Tower Elevation */}
              <div
                onClick={() =>
                  setLightboxData({
                    title: "Godrej Brooklyn Avenue — Exterior Elevation",
                    subtitle: "2 High-Rise Towers · 4B + G + 45/46 Floors at KPHB Phase 4, Kukatpally",
                    src: heroImg,
                    alt: "Godrej Brooklyn Avenue dual high-rise residential towers full exterior elevation",
                  })
                }
                className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 cursor-pointer group relative"
              >
                <img
                  src={heroImg}
                  alt="Godrej Brooklyn Avenue dual high-rise towers exterior elevation in Kukatpally"
                  loading="lazy"
                  className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                <div className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/80 text-white">
                  <Maximize2 className="w-4 h-4" />
                </div>
                <div className="absolute bottom-3 left-3 right-3">
                  <div className="text-xs font-bold text-amber-400">Exterior Elevation</div>
                  <div className="text-xs text-slate-200 mt-0.5">45/46-Floor High-Rise Towers</div>
                </div>
              </div>

              {/* Slot 2B: Angled Tower Perspective */}
              <div
                onClick={() =>
                  setLightboxData({
                    title: "Godrej Brooklyn Avenue — Angled Facade Perspective",
                    subtitle: "Architectural vertical fins, private sky balconies & dusk facade finish",
                    src: towerAngleImg,
                    alt: "Godrej Brooklyn Avenue angled upward facade view of luxury residential tower",
                  })
                }
                className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 cursor-pointer group relative"
              >
                <img
                  src={towerAngleImg}
                  alt="Godrej Brooklyn Avenue angled high-rise facade elevation in Kukatpally"
                  loading="lazy"
                  className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                <div className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/80 text-white">
                  <Maximize2 className="w-4 h-4" />
                </div>
                <div className="absolute bottom-3 left-3 right-3">
                  <div className="text-xs font-bold text-amber-400">Tower Architecture</div>
                  <div className="text-xs text-slate-200 mt-0.5">Angled Facade &amp; Balconies</div>
                </div>
              </div>

              {/* Slot 2C: Grand Entrance Arrival */}
              <div
                onClick={() =>
                  setLightboxData({
                    title: "Godrej Brooklyn Avenue — Grand Entrance Boulevard",
                    subtitle: "Signature entry signage, tree-lined avenue & gated arrival plaza",
                    src: entranceGateImg,
                    alt: "Godrej Brooklyn Avenue grand entrance gate and landscaped boulevard road",
                  })
                }
                className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 cursor-pointer group relative"
              >
                <img
                  src={entranceGateImg}
                  alt="Godrej Brooklyn Avenue main entrance gate and tree-lined approach road"
                  loading="lazy"
                  className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                <div className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/80 text-white">
                  <Maximize2 className="w-4 h-4" />
                </div>
                <div className="absolute bottom-3 left-3 right-3">
                  <div className="text-xs font-bold text-amber-400">Grand Entrance</div>
                  <div className="text-xs text-slate-200 mt-0.5">Signature Avenue &amp; Gateway</div>
                </div>
              </div>

              {/* Slot 2D: Placeholder for Courtyard / Night View */}
              <AssetPlaceholderCard
                title="DUMBO Courtyard & Night View"
                subtitle="20+ Brooklyn-inspired landscape gardens & night lighting (upload asset anytime)."
                assetHint="src/assets/godrej-kukatpally/dumbo-courtyard.jpg"
                onAction={() => openPopup("Gallery – Request Landscape Renders")}
              />
            </div>
          </div>
        </section>

        {/* SECTION 3: CONFIGURATIONS & INDICATIVE PRICING TABLE */}
        <section id="pricing" className="py-16 border-b border-slate-800/80 bg-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-3xl">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Residences &amp; Price Matrix
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Configurations &amp; Indicative Pricing
              </h2>
              <p className="text-sm text-slate-300 mt-2">
                Compare residence bands across 3 BHK, 3 BHK + Utility, and 4 BHK layouts. Each row links directly to an all-inclusive cost sheet request.
              </p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="gba-pricing-caption"
              className="gba-table-wrap rounded-2xl border border-slate-800 bg-slate-900/70"
            >
              <table className="gba-pricing-table w-full text-left border-collapse">
                <caption id="gba-pricing-caption" className="sr-only">
                  Godrej Brooklyn Avenue configurations, area bands, and indicative pricing
                </caption>
                <thead className="bg-slate-900 border-b border-slate-800 text-xs uppercase tracking-wider text-amber-400">
                  <tr>
                    <th className="py-4 px-5 font-bold">Configuration</th>
                    <th className="py-4 px-5 font-bold">Area Range</th>
                    <th className="py-4 px-5 font-bold">Indicative Starting Price</th>
                    <th className="py-4 px-5 font-bold">Price Notes</th>
                    <th className="py-4 px-5 font-bold text-right">All-Inclusive Cost Sheet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-sm">
                  {CONFIGURATIONS.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-900/90 transition-colors">
                      <th scope="row" className="py-4 px-5 font-extrabold text-white text-base">
                        {row.configuration}
                      </th>
                      <td data-label="Area Range" className="py-4 px-5 text-slate-200 font-medium">
                        {row.carpetOrSuperArea}
                      </td>
                      <td data-label="Indicative Price" className="py-4 px-5 font-extrabold text-amber-400">
                        {row.startingPrice}
                      </td>
                      <td data-label="Price Notes" className="py-4 px-5 text-xs text-slate-400">
                        {row.portalNote}
                      </td>
                      <td data-label="Action" className="py-4 px-5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <Button
                            size="sm"
                            onClick={() => openPopup(`Get Cost Sheet – ${row.configuration}`)}
                            className="lead-btn bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg"
                          >
                            <FileText className="w-3.5 h-3.5 mr-1.5" />
                            Get All-Inclusive Cost Sheet
                          </Button>
                          <a
                            href={buildWaHref(`${DEFAULT_WA_TEXT} ${row.waSuffix}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp cost sheet for ${row.configuration}`}
                            className="whatsapp-btn inline-flex items-center justify-center p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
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

            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs text-slate-300 leading-relaxed">
              <strong className="text-amber-300">Pricing Note: </strong>
              Final unit pricing varies by floor rise, preferential location charges (PLC), clubhouse &amp; corpus charges, and applicable government levies (GST, stamp duty, and registration). Request an itemized cost sheet tailored to your preferred floor band.
            </div>
          </div>
        </section>

        {/* SECTION 4: CLUBHOUSE FEATURE SECTION (The Milestones Club G+7) & AMENITIES */}
        <section id="clubhouse" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  The Milestones Club · G+7 Levels
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  ~72,000 – 75,000 Sq. Ft. Clubhouse &amp; Rooftop Infinity Pool
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Spread across <strong className="text-white">G+7 levels</strong>, <em>The Milestones Club</em> anchors community life with 25+ indoor clubhouse facilities and 20+ outdoor recreation zones — spanning a rooftop infinity pool, co-working hub with outdoor working pods, spa, salon, jacuzzi, dance studio, and multi-sport courts.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Button
                    onClick={() => openPopup("Clubhouse – Download Amenity Brochure")}
                    className="lead-btn bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs h-10 px-5 rounded-xl"
                  >
                    <Waves className="w-4 h-4 mr-1.5" /> Explore Club Amenities
                  </Button>
                </div>
              </div>

              {/* Media Slot 3: Uploaded Milestones Club Exterior + Rooftop Pool Placeholder */}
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
                  className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 cursor-pointer group relative h-64"
                >
                  <img
                    src={milestonesClubImg}
                    alt="The Milestones Club G+7 luxury clubhouse exterior at Godrej Brooklyn Avenue"
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/20 to-transparent" />
                  <div className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/80 text-white">
                    <Maximize2 className="w-4 h-4" />
                  </div>
                  <div className="absolute bottom-3 left-4 right-4">
                    <div className="text-xs font-bold text-amber-400">The Milestones Club</div>
                    <div className="text-xs text-slate-200 mt-0.5">G+7 Clubhouse · ~72,000–75,000 sq. ft.</div>
                  </div>
                </div>

                <AssetPlaceholderCard
                  title="Rooftop Infinity Pool & Sky Deck"
                  subtitle="Elevated lap & leisure pool overlooking KPHB skyline."
                  assetHint="src/assets/godrej-kukatpally/rooftop-infinity-pool.jpg"
                  aspectClass="h-64"
                  onAction={() => openPopup("Infinity Pool Visual – Request Brochure")}
                />
              </div>
            </div>

            {/* Categorized Amenity & Specification Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {AMENITY_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <div
                    key={cat.title}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4 hover:border-amber-500/35 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 text-amber-400">
                      <Icon className="w-5 h-5" />
                      <h3 className="text-base font-bold text-white">{cat.title}</h3>
                    </div>
                    <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                      {cat.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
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

        {/* SECTION 5: MASTER PLAN & FLOOR PLANS (Tabbed View + Lightbox Zoom) */}
        <section id="floor-plans" className="py-16 border-b border-slate-800/80 bg-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Master Plan &amp; Residence Layouts
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  Master Plan &amp; Floor Plans
                </h2>
              </div>

              {/* Accessible Tabs */}
              <div
                role="tablist"
                aria-label="Master plan and floor plan tabs"
                className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 pb-0.5"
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
                      className={`relative px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                        isSelected
                          ? "text-amber-400 after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-amber-400"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
              <div className="lg:col-span-7">
                <div
                  onClick={() =>
                    setLightboxData({
                      title: activePlan.title,
                      subtitle: `${activePlan.subtitle} (Upload or drop ${activePlan.assetSlot} for full graphic render.)`,
                    })
                  }
                  className="cursor-pointer"
                >
                  <AssetPlaceholderCard
                    title={activePlan.label + " Architectural Plan Slot"}
                    subtitle="Sanctioned layout graphic placeholder — click to zoom specification summary or drop uploaded plan image later."
                    assetHint={activePlan.assetSlot}
                    aspectClass="min-h-[300px]"
                    actionLabel="Download Official Floor Plans PDF"
                    onAction={() => openPopup(`Floor Plans Tab – ${activePlan.label}`)}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                  {activePlan.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {activePlan.subtitle}
                </p>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
                  {activePlan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2 flex flex-wrap gap-3">
                  <Button
                    onClick={() => openPopup(`Download Floor Plans – ${activePlan.label}`)}
                    className="lead-btn bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs h-10 px-5 rounded-xl"
                  >
                    <Download className="w-4 h-4 mr-1.5" /> Download Floor Plans
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      setLightboxData({
                        title: activePlan.title,
                        subtitle: activePlan.subtitle,
                      })
                    }
                    className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs h-10 px-4 rounded-xl"
                  >
                    <Maximize2 className="w-3.5 h-3.5 mr-1.5" /> Preview Zoom
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: INTERIOR / MODEL FLAT GALLERY (Media Slot 5 Placeholders) */}
        <section id="interiors" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center max-w-2xl mx-auto">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Model Flat &amp; Interior Finishes
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Interior &amp; Model Residence Views
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-2">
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
                  aspectClass="h-56"
                  actionLabel="Request Sample Flat Tour"
                  onAction={() => openPopup(`Model Flat Tour – ${card.title}`)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 7: LOCATION & CONNECTIVITY + MAP */}
        <section id="connectivity" className="py-16 border-b border-slate-800/80 bg-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-3xl mx-auto">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center justify-center gap-1.5">
                <Compass className="w-3.5 h-3.5" /> KPHB Phase 4, Kukatpally · 500085
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Location &amp; Connectivity Timeline
              </h2>
              <p className="text-sm text-slate-300 mt-2">
                {LOCATION_ADDRESS} — direct Red Line Metro &amp; IT corridor access.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {CONNECTIVITY_CATEGORIES.map((group) => {
                const Icon = group.icon;
                return (
                  <div
                    key={group.title}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                      <Icon className="w-4 h-4" />
                      <span>{group.title}</span>
                    </div>
                    <div className="divide-y divide-slate-800/80">
                      {group.items.map((item) => (
                        <div
                          key={item.label}
                          className="py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-slate-300">{item.label}</span>
                          <span className="font-bold text-amber-300 shrink-0">{item.time}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-2xl">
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

        {/* SECTION 8: WHY BUY THROUGH NAANI.IN TRUST & ADVISORY STRIP */}
        <section id="why-naani" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center max-w-3xl mx-auto">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Trusted Advisory Strip
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Why Buy Through Naani.in
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2">
                Dedicated Hyderabad real estate guidance with zero buyer brokerage, complete paperwork clarity, and direct developer coordination.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {NAANI_TRUST_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-2.5"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-white">{pillar.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 9: FAQ ACCORDION */}
        <section id="faqs" className="py-16 border-b border-slate-800/80 bg-[#070b14]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Project Clarifications
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Frequently Asked Questions
              </h2>
            </div>

            <Accordion type="single" collapsible className="space-y-3">
              {FAQS.map((faq, idx) => (
                <AccordionItem
                  key={idx}
                  value={`faq-${idx}`}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 px-5"
                >
                  <AccordionTrigger className="text-white font-bold text-left hover:text-amber-400 py-4 text-sm sm:text-base">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-slate-300 text-xs sm:text-sm leading-relaxed pb-4">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* SECTION 10: FINAL CTA + RERA & PRICING DISCLAIMER */}
        <section className="py-16 bg-gradient-to-b from-[#090e1c] to-[#05080f]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/90 to-slate-950 p-6 sm:p-10 text-center space-y-5 shadow-2xl">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Site Visits Open: {SITE_VISIT_HOURS}
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
                Book a Private Tour of {PROJECT_NAME}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
                Receive the latest floor availability, unit-wise all-inclusive cost sheets, and RERA/HMDA document verification from Naani Projects.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  size="lg"
                  onClick={() => openPopup("Footer CTA – Schedule Site Visit")}
                  className="lead-btn bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold h-12 px-6 rounded-xl"
                >
                  <Calendar className="w-4 h-4 mr-2" /> Schedule Site Visit
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => openPopup("Footer CTA – Download Brochure & Cost Sheet")}
                  className="lead-btn border-amber-500/50 bg-slate-900/80 hover:bg-slate-800 text-amber-300 font-bold h-12 px-6 rounded-xl"
                >
                  <Download className="w-4 h-4 mr-2" /> Download Brochure &amp; Cost Sheet
                </Button>
                <a
                  href={buildWaHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whatsapp-btn inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold h-12 px-6 rounded-xl"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp +91 94939 43946
                </a>
                <a
                  href={PHONE_HREF}
                  className="call-btn inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-400 font-bold h-12 px-5 rounded-xl"
                >
                  <Phone className="w-4 h-4" /> {PHONE_NUMBER}
                </a>
              </div>
            </div>

            {/* RERA & Pricing Disclaimer */}
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-5 text-[11px] text-slate-400 leading-relaxed space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300 font-semibold">
                <span>
                  TG RERA Registration: <span className="font-mono text-amber-400">{RERA_NUMBER}</span> · HMDA Permit:{" "}
                  <span className="font-mono text-amber-400">{HMDA_APPROVAL}</span>
                </span>
                <a
                  href="https://rera.telangana.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline inline-flex items-center gap-1"
                >
                  Verify on TG RERA Portal <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p>
                <strong>Disclaimer:</strong> All prices, configurations, areas, floor plans, specifications, and availability are indicative and subject to revision by the developer (Godrej Properties Limited). Quoted starting prices exclude floor-rise charges, preferential location charges (PLC), clubhouse &amp; maintenance deposits, GST, stamp duty, and registration charges unless explicitly specified in the official developer cost sheet.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* NATIVE ACCESSIBLE <dialog> LIGHTBOX FOR GALLERY & FLOOR PLANS */}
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
        className="gba-lightbox m-auto max-w-4xl w-[calc(100%-2rem)] rounded-2xl border border-slate-700 bg-[#0b1120] p-5 sm:p-6 text-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h1 id="gba-lightbox-title" className="text-base sm:text-lg font-bold text-white">
            {lightboxData?.title || PROJECT_NAME}
          </h1>
          <button
            type="button"
            autoFocus
            onClick={() => setLightboxData(null)}
            aria-label="Close lightbox"
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {lightboxData?.src ? (
          <img
            src={lightboxData.src}
            alt={lightboxData.alt || lightboxData.title}
            className="w-full max-h-[70vh] object-contain rounded-xl bg-black/50"
          />
        ) : (
          <div className="rounded-xl border border-dashed border-amber-500/40 bg-slate-900/70 p-8 text-center space-y-4">
            <ImagePlus className="w-10 h-10 text-amber-400 mx-auto" />
            <p className="text-sm text-slate-200 max-w-lg mx-auto">{lightboxData?.subtitle}</p>
            <Button
              onClick={() => {
                setLightboxData(null);
                openPopup(`Lightbox Request – ${lightboxData?.title || "Floor Plan"}`);
              }}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              <Download className="w-4 h-4 mr-1.5" /> Request Official High-Res PDF
            </Button>
          </div>
        )}

        {lightboxData?.src && lightboxData?.subtitle && (
          <p className="text-xs text-slate-400 mt-3 text-center">{lightboxData.subtitle}</p>
        )}
      </dialog>

      {/* MOBILE STICKY ACTION BAR */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800 p-2.5 px-3 grid grid-cols-3 gap-2 shadow-2xl">
        <a
          href={PHONE_HREF}
          className="call-btn flex items-center justify-center gap-1.5 bg-slate-900 border border-slate-800 text-amber-400 py-2.5 rounded-xl text-xs font-bold"
        >
          <Phone size={14} /> Call
        </a>
        <a
          href={buildWaHref()}
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp-btn flex items-center justify-center gap-1.5 bg-emerald-600 text-white py-2.5 rounded-xl text-xs font-bold"
        >
          <MessageCircle size={14} /> WhatsApp
        </a>
        <button
          type="button"
          onClick={() => openPopup("Mobile Sticky – Cost Sheet")}
          className="lead-btn flex items-center justify-center gap-1.5 bg-amber-500 text-slate-950 py-2.5 rounded-xl text-xs font-extrabold"
        >
          <Download size={14} /> Cost Sheet
        </button>
      </div>

      {/* Existing Popup & Scroll-Trigger Lead Capture */}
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
