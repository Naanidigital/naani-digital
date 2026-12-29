import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import LeadCapturePopup from "@/components/LeadCapturePopup";
import ScrollTriggerPopup from "@/components/ScrollTriggerPopup";
import { useLeadPopup } from "@/hooks/useLeadPopup";
import { PROJECT_PUBLICATION_GATES } from "@/config/projectGates";
import {
  PRESTIGE_KOMPALLY_ADDITIONAL_COSTS,
  PRESTIGE_KOMPALLY_AMENITIES,
  PRESTIGE_KOMPALLY_CONFIGURATIONS,
  PRESTIGE_KOMPALLY_DISCLAIMER,
  PRESTIGE_KOMPALLY_DISTANCES,
  PRESTIGE_KOMPALLY_FAQS,
  PRESTIGE_KOMPALLY_PROJECT,
  PRESTIGE_KOMPALLY_REQUIRED_DOCS,
  PRESTIGE_KOMPALLY_VERIFICATION_MATRIX,
} from "@/data/prestigeKompallyData";
import {
  NAANI_PHONE,
  buildWhatsAppUrl,
  detectPageContext,
  sendLeadToSheet,
} from "@/lib/leadProfile";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  Compass,
  FileText,
  Instagram,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
  Youtube,
} from "lucide-react";

import townshipConceptImg from "@/assets/prestige-kompally/township-concept-illustrative.jpg";
import clubhouseConceptImg from "@/assets/prestige-kompally/clubhouse-concept-illustrative.jpg";

type VisualSlide = {
  id: string;
  label: string;
  caption: string;
  src: string;
  alt: string;
};

const EDITORIAL_VISUALS: VisualSlide[] = [
  {
    id: "township",
    label: "Township Architecture",
    caption: "Illustrative architectural concept — proposed ~40-acre NH-44 skyline",
    src: townshipConceptImg,
    alt: "Illustrative architectural concept of a luxury high-rise township along North Hyderabad NH-44",
  },
  {
    id: "clubhouse",
    label: "Clubhouse & Greens",
    caption: "Illustrative pavilion concept — proposed ~2 lakh sq.ft. lifestyle hub & landscaped courts",
    src: clubhouseConceptImg,
    alt: "Illustrative concept of a multi-level contemporary clubhouse pavilion with landscaped courtyards",
  },
];

export default function PrestigeKompallyPage() {
  const [activeVisualIdx, setActiveVisualIdx] = useState<number>(0);
  const [activeConfigTab, setActiveConfigTab] = useState<string>("All");
  const lightboxRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownOutsideRef = useRef<boolean>(false);

  const { open, setOpen, source, projectName, openPopup } = useLeadPopup(
    PRESTIGE_KOMPALLY_PROJECT.name
  );

  // Inline advisory request state
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    configuration: "3 BHK (Indicative ₹1.25 Cr+)",
    queryType: "Brochure & Official Price Sheet Alerts",
    consent: true,
  });
  const [formSubmitted, setFormSubmitted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  // Usual 6-second automatic popup
  useEffect(() => {
    const timer = setTimeout(
      () => openPopup("Auto Popup", PRESTIGE_KOMPALLY_PROJECT.name),
      6000
    );
    return () => clearTimeout(timer);
  }, [openPopup]);

  const isPubliclyApproved = PROJECT_PUBLICATION_GATES.prestigeKompally;
  const pageUrl =
    typeof window !== "undefined"
      ? window.location.href
      : PRESTIGE_KOMPALLY_PROJECT.canonicalUrl;

  const pageContext = detectPageContext({
    propertyName: PRESTIGE_KOMPALLY_PROJECT.name,
    projectName: PRESTIGE_KOMPALLY_PROJECT.name,
    projectSlug: PRESTIGE_KOMPALLY_PROJECT.slug,
    builderName: PRESTIGE_KOMPALLY_PROJECT.developer,
    location: "Kompally",
    propertyType: PRESTIGE_KOMPALLY_PROJECT.propertyType,
    pageUrl,
    sourcePage: typeof document !== "undefined" ? document.referrer : "",
  });

  const waHref = buildWhatsAppUrl(null, pageContext, "knowmore");
  const currentVisual = EDITORIAL_VISUALS[activeVisualIdx] || EDITORIAL_VISUALS[0];

  const configFilterTabs = ["All", ...PRESTIGE_KOMPALLY_CONFIGURATIONS.map((c) => c.configuration)];
  const visibleConfigs =
    activeConfigTab === "All"
      ? PRESTIGE_KOMPALLY_CONFIGURATIONS
      : PRESTIGE_KOMPALLY_CONFIGURATIONS.filter((c) => c.configuration === activeConfigTab);

  // Accessible native <dialog> lightbox controls
  const openLightbox = () => {
    const dlg = lightboxRef.current;
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
  };

  const closeLightbox = () => {
    const dlg = lightboxRef.current;
    if (dlg && dlg.open) {
      dlg.close();
    }
  };

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dlg: HTMLDialogElement) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || formData.phone.replace(/\D/g, "").length < 10) {
      alert("Please enter your name and a valid 10-digit mobile number.");
      return;
    }
    if (!formData.consent) {
      alert("Please confirm consent to receive updates.");
      return;
    }

    setSubmitting(true);
    try {
      await sendLeadToSheet({
        profile: {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          lookingFor: formData.configuration.split(" (")[0],
          capturedAt: new Date().toISOString(),
        },
        context: pageContext,
        leadSource: `Prestige Kompally Editorial Form (${formData.queryType}) [Consent Given: true]`,
      });
      setFormSubmitted(true);
    } catch (err) {
      console.error("Lead submission error:", err);
      setFormSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://www.naani.in/" },
          { "@type": "ListItem", position: 2, name: "Projects", item: "https://www.naani.in/projects" },
          {
            "@type": "ListItem",
            position: 3,
            name: PRESTIGE_KOMPALLY_PROJECT.name,
            item: PRESTIGE_KOMPALLY_PROJECT.canonicalUrl,
          },
        ],
      },
      {
        "@type": "Residence",
        name: PRESTIGE_KOMPALLY_PROJECT.name,
        description: PRESTIGE_KOMPALLY_PROJECT.metaDescription,
        url: PRESTIGE_KOMPALLY_PROJECT.canonicalUrl,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Kompally",
          addressRegion: "Telangana",
          addressCountry: "IN",
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: PRESTIGE_KOMPALLY_FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <>
      <SEOHead
        title={PRESTIGE_KOMPALLY_PROJECT.seoTitle}
        description={PRESTIGE_KOMPALLY_PROJECT.metaDescription}
        canonicalUrl={PRESTIGE_KOMPALLY_PROJECT.canonicalUrl}
        keywords="Prestige Kompally, Prestige Kompally Hyderabad, Prestige Kompally price, Prestige Kompally floor plans, Kompally apartments, North Hyderabad luxury residences"
        robots={isPubliclyApproved ? "index,follow" : "noindex,nofollow"}
        structuredData={structuredData}
      />

      {/* Scoped dialog & responsive table styles aligned with Modern Web Guidance */}
      <style>{`
        .pk-lightbox:modal {
          overscroll-behavior: contain;
        }
        .pk-lightbox::backdrop {
          background: rgba(15, 20, 30, 0.85);
          backdrop-filter: blur(6px);
          overflow: hidden;
          overscroll-behavior: contain;
        }
        .pk-table-wrap {
          overflow-x: auto;
          container-type: inline-size;
        }
        @container (width < 620px) {
          .pk-config-table, .pk-config-table thead, .pk-config-table tbody, .pk-config-table tr, .pk-config-table th, .pk-config-table td {
            display: block;
          }
          .pk-config-table thead {
            display: none;
          }
          .pk-config-table tr {
            margin-block-end: 0.875rem;
            border: 1px solid #E5DFD3;
            border-radius: 0.75rem;
            padding: 0.75rem 1rem;
            background: #FFFFFF;
          }
          .pk-config-table td {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-block: 0.4rem;
            border: none;
          }
          .pk-config-table td::before {
            content: attr(data-label);
            font-size: 0.75rem;
            color: #6B7280;
            font-weight: 500;
          }
        }
      `}</style>

      {/* LIGHT-LUXURY EDITORIAL CANVAS (Ivory #FAF8F4 · Charcoal #161B26 · Brushed Gold #8C6418) */}
      <div className="min-h-screen bg-[#FAF8F4] text-[#161B26] font-sans antialiased pt-20 selection:bg-[#C99A3B]/20 selection:text-[#161B26]">
        {/* FULL-BLEED ARCHITECTURAL HERO */}
        <section className="relative">
          <div className="relative min-h-[540px] lg:min-h-[600px] flex items-end overflow-hidden bg-[#141923]">
            <img
              src={townshipConceptImg}
              alt="Illustrative twilight architectural skyline concept in North Hyderabad"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
              loading="eager"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141923] via-[#141923]/60 to-[#141923]/30" />

            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-14 pb-28 lg:pb-32">
              <nav
                aria-label="Breadcrumb"
                className="text-xs tracking-wide text-stone-300 flex flex-wrap items-center gap-2 mb-6"
              >
                <Link to="/" className="hover:text-white transition-colors">
                  Home
                </Link>
                <span className="text-stone-500">/</span>
                <Link to="/projects" className="hover:text-white transition-colors">
                  Projects
                </Link>
                <span className="text-stone-500">/</span>
                <Link to="/projects-in-kompally" className="hover:text-white transition-colors">
                  Kompally
                </Link>
                <span className="text-stone-500">/</span>
                <span className="text-[#E5C67E] font-medium">Prestige Kompally</span>
              </nav>

              <div className="max-w-3xl space-y-4">
                <p className="text-xs uppercase tracking-[0.22em] text-[#E5C67E] font-semibold">
                  Kompally – Gundlapochampally · NH-44 North Hyderabad · Pre-Launch Showcase
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium text-white tracking-tight leading-[1.08]">
                  Prestige Kompally
                </h1>
                <p className="text-base sm:text-lg text-stone-200 font-light leading-relaxed max-w-2xl">
                  A proposed high-rise residential address along the NH-44 growth corridor offering thoughtfully scaled{" "}
                  <strong className="font-medium text-white">2, 2.5, 3, 3.5 &amp; 4 BHK residences</strong> with expansive landscaped grounds and a dedicated lifestyle clubhouse.
                </p>

                <div className="pt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openPopup("Hero Enquire Now", PRESTIGE_KOMPALLY_PROJECT.name)}
                    className="px-6 py-3 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-xs sm:text-sm tracking-wide transition-colors shadow-lg"
                  >
                    Enquire Now
                  </button>
                  <button
                    type="button"
                    onClick={() => openPopup("Request Floor Plans CTA", PRESTIGE_KOMPALLY_PROJECT.name)}
                    className="px-6 py-3 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white font-medium text-xs sm:text-sm tracking-wide transition-colors"
                  >
                    Request Floor Plans
                  </button>
                  <a
                    href={waHref}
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
                  Indicative Range*
                </div>
                <div className="font-serif text-lg sm:text-xl lg:text-[22px] text-[#161B26] mt-1 font-medium whitespace-nowrap">
                  ₹94.6L – ₹2.49 Cr
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">2 to 4 BHK Residences</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Proposed Land Extent
                </div>
                <div className="font-serif text-xl sm:text-2xl text-[#161B26] mt-1 font-medium">
                  ~40 Acres
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">~80% Open Greens Target</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Architecture
                </div>
                <div className="font-serif text-xl sm:text-2xl text-[#161B26] mt-1 font-medium">
                  12 Towers
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">2B + 3P + 48–50 Floors</div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                  Clubhouse Concept
                </div>
                <div className="font-serif text-xl sm:text-2xl text-[#161B26] mt-1 font-medium">
                  ~2 Lakh Sq.Ft.
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">6,000+ Proposed Homes</div>
              </div>

              <div className="col-span-2 md:col-span-1 p-5 sm:p-6 flex flex-col justify-between bg-[#FAF8F4] rounded-b-2xl md:rounded-b-none md:rounded-r-2xl">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.15em] text-[#8C6418] font-semibold">
                    Status &amp; Timeline
                  </div>
                  <div className="text-sm font-semibold text-[#161B26] mt-1">
                    Pre-Launch Indicative
                  </div>
                  <div className="text-[11px] text-[#6B7280] mt-0.5">
                    Target: Dec 2030 · RERA Pending
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openPopup("Get Latest Price CTA", PRESTIGE_KOMPALLY_PROJECT.name)}
                  className="mt-3 text-left text-xs font-semibold text-[#8C6418] hover:text-[#161B26] inline-flex items-center gap-1 transition-colors"
                >
                  <span>Get Latest Price</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: EDITORIAL VISION & GALLERY SPREAD */}
        <section className="py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Project Overview
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26] leading-tight">
                  Elevated High-Rise Living on North Hyderabad&apos;s NH-44 Corridor
                </h2>
              </div>

              <div className="space-y-4 text-sm sm:text-base text-[#4B5563] leading-relaxed">
                <p>
                  Positioned in the rapidly maturing{" "}
                  <strong className="font-semibold text-[#161B26]">Kompally–Gundlapochampally</strong> micro-market near Suchitra Junction, Prestige Kompally is envisioned as a landmark multi-tower township designed around spacious urban families.
                </p>
                <p>
                  Preliminary project literature outlines{" "}
                  <strong className="font-semibold text-[#161B26]">12 high-rise residential towers</strong> (2 basements, 3 podiums, and 48–50 residential levels) framing extensive open green lungs and a central ~2 lakh sq.ft. lifestyle pavilion. Prestige Group management confirmed a land tie-up in Kompally during a January 2026 investor call, while official Telangana RERA registration and developer launch schedules are awaited.
                </p>
              </div>

              <div className="pt-4 border-t border-[#E5DFD3] grid grid-cols-3 gap-6">
                <div>
                  <div className="font-serif text-2xl sm:text-3xl text-[#161B26]">1,100–2,900</div>
                  <div className="text-xs text-[#6B7280] mt-1">Sq.Ft. Indicative Sizes</div>
                </div>
                <div>
                  <div className="font-serif text-2xl sm:text-3xl text-[#161B26]">~80%</div>
                  <div className="text-xs text-[#6B7280] mt-1">Proposed Open Space</div>
                </div>
                <div>
                  <div className="font-serif text-2xl sm:text-3xl text-[#161B26]">NH-44</div>
                  <div className="text-xs text-[#6B7280] mt-1">Direct Highway Access</div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => openPopup("Schedule a Discussion CTA", PRESTIGE_KOMPALLY_PROJECT.name)}
                  className="px-6 py-3 rounded-full bg-[#161B26] hover:bg-[#242C3D] text-white text-xs sm:text-sm font-medium tracking-wide transition-colors"
                >
                  Schedule a Discussion
                </button>
                <a
                  href={`tel:+91${NAANI_PHONE}`}
                  className="call-btn inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#8C6418] hover:text-[#161B26] transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span>+91 94939 43946</span>
                </a>
              </div>
            </div>

            {/* Right Editorial Gallery Card + Switcher */}
            <div className="lg:col-span-6 space-y-4">
              <div className="relative rounded-2xl overflow-hidden bg-white border border-[#E5DFD3] shadow-sm group">
                <img
                  src={currentVisual.src}
                  alt={currentVisual.alt}
                  className="w-full h-[360px] sm:h-[430px] object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <button
                  type="button"
                  onClick={openLightbox}
                  aria-label="Inspect architectural visual fullscreen"
                  className="absolute top-4 right-4 p-2.5 rounded-full bg-white/90 hover:bg-white text-[#161B26] shadow-md transition-colors"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <div className="p-4 sm:p-5 bg-white border-t border-[#EDE8DD] flex items-center justify-between gap-4">
                  <p className="text-xs text-[#4B5563]">{currentVisual.caption}</p>
                  <span className="text-[11px] uppercase tracking-wider text-[#8C6418] font-semibold shrink-0">
                    Concept Visual
                  </span>
                </div>
              </div>

              <div className="flex gap-3">
                {EDITORIAL_VISUALS.map((vis, idx) => (
                  <button
                    type="button"
                    key={vis.id}
                    onClick={() => setActiveVisualIdx(idx)}
                    className={`flex-1 flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ${
                      activeVisualIdx === idx
                        ? "bg-white border-[#C99A3B] shadow-sm"
                        : "bg-[#F3EFE6]/60 border-[#E5DFD3] hover:bg-white"
                    }`}
                  >
                    <img
                      src={vis.src}
                      alt={vis.label}
                      className="w-16 h-12 rounded-lg object-cover shrink-0"
                    />
                    <span className="text-xs font-semibold text-[#161B26]">{vis.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: CONFIGURATIONS & INDICATIVE PRICING (Interactive Tabs + Responsive Table) */}
        <section className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                  Residences &amp; Floor Plan Bands
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                  Indicative Configurations &amp; Pricing*
                </h2>
                <p className="text-sm text-[#4B5563]">
                  Select a residence category to review preliminary advertised size bands and approximate entry base rates prior to official unit-wise cost sheets.
                </p>
              </div>

              {/* Accessible Horizontal Scroll Tablist (Modern Web Guidance) */}
              <div
                role="tablist"
                aria-label="Filter apartment configurations"
                className="flex items-center gap-1 overflow-x-auto border-b border-[#E5DFD3] pb-0.5 shrink-0"
              >
                {configFilterTabs.map((tab) => {
                  const selected = activeConfigTab === tab;
                  return (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      key={tab}
                      onClick={() => setActiveConfigTab(tab)}
                      className={`relative px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        selected
                          ? "text-[#8C6418] after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#C99A3B]"
                          : "text-[#6B7280] hover:text-[#161B26]"
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Semantic Responsive Table Container */}
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="pk-config-table-caption"
              className="pk-table-wrap rounded-2xl border border-[#E5DFD3] bg-[#FAF8F4]/50"
            >
              <table className="pk-config-table w-full text-left border-collapse">
                <caption id="pk-config-table-caption" className="sr-only">
                  Prestige Kompally indicative apartment configurations and base starting prices
                </caption>
                <thead className="bg-[#F3EFE6] text-[11px] uppercase tracking-[0.14em] text-[#57534E]">
                  <tr>
                    <th className="py-4 px-6 font-semibold">Configuration</th>
                    <th className="py-4 px-6 font-semibold">Indicative Size Band</th>
                    <th className="py-4 px-6 font-semibold">Advertised Base Starting*</th>
                    <th className="py-4 px-6 font-semibold">Approx. Base Rate*</th>
                    <th className="py-4 px-6 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE8DD] text-sm">
                  {visibleConfigs.map((row) => (
                    <tr
                      key={row.configuration}
                      className="hover:bg-white transition-colors"
                    >
                      <th
                        scope="row"
                        className="py-4 px-6 font-serif text-lg font-medium text-[#161B26]"
                      >
                        {row.configuration}
                      </th>
                      <td data-label="Indicative Size Band" className="py-4 px-6 text-[#374151]">
                        {row.advertisedSize}
                      </td>
                      <td
                        data-label="Advertised Base Starting*"
                        className="py-4 px-6 font-semibold text-[#161B26]"
                      >
                        {row.advertisedStartingPrice}
                      </td>
                      <td data-label="Approx. Base Rate*" className="py-4 px-6 text-[#4B5563]">
                        {row.approxEntryRate}
                      </td>
                      <td data-label="Details" className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            openPopup(
                              `Request Floor Plan (${row.configuration})`,
                              PRESTIGE_KOMPALLY_PROJECT.name
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6418] hover:text-[#161B26] transition-colors"
                        >
                          <span>Request Floor Plans</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Additional Cost Factors Transparency Row */}
            <div className="rounded-xl bg-[#FAF8F4] border border-[#E5DFD3] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6418] shrink-0">
                Additional Cost Components to Verify
              </div>
              <div className="flex flex-wrap gap-2">
                {PRESTIGE_KOMPALLY_ADDITIONAL_COSTS.map((item) => (
                  <span
                    key={item}
                    className="px-3 py-1 rounded-full bg-white border border-[#E5DFD3] text-xs text-[#4B5563]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: LIFESTYLE & CLUBHOUSE AMENITIES */}
        <section className="py-16 lg:py-24 bg-[#FAF8F4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-5">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Clubhouse &amp; Outdoor Masterplan
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26] leading-tight">
                Curated Amenities Across ~2 Lakh Sq.Ft.
              </h2>
              <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed">
                Designed around multi-generational family routines, the proposed master plan pairs open central lawns with dedicated indoor fitness, sports, co-working, and celebration spaces. Final amenity specifications will be confirmed upon master plan sanctioning.
              </p>
              <div className="rounded-2xl overflow-hidden border border-[#E5DFD3] bg-white shadow-sm">
                <img
                  src={clubhouseConceptImg}
                  alt="Illustrative clubhouse lounge and courtyard pool concept"
                  loading="lazy"
                  className="w-full h-64 object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {PRESTIGE_KOMPALLY_AMENITIES.map((group) => (
                <div
                  key={group.category}
                  className="p-5 rounded-2xl bg-white border border-[#E5DFD3] space-y-3"
                >
                  <div className="text-xs uppercase tracking-[0.16em] text-[#8C6418] font-semibold border-b border-[#F0ECE2] pb-2">
                    {group.category}
                  </div>
                  <ul className="space-y-2 text-sm text-[#374151]">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#8C6418] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: LOCATION CONNECTIVITY & MAP */}
        <section className="py-16 lg:py-20 bg-white border-y border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-2">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" /> North Hyderabad Location
                </span>
                <h2 className="font-serif text-3xl font-medium text-[#161B26]">
                  Kompally – NH-44 Connectivity
                </h2>
                <p className="text-sm text-[#4B5563] leading-relaxed">
                  Positioned near Suchitra Junction and NH-44, suited for families anchored in North Hyderabad and Secunderabad as well as Outer Ring Road commuters. Compare peak-hour commute times to Western IT hubs before deciding.
                </p>
              </div>

              <div className="divide-y divide-[#EDE8DD] border-y border-[#EDE8DD]">
                {PRESTIGE_KOMPALLY_DISTANCES.map((d) => (
                  <div
                    key={d.landmark}
                    className="py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="text-[#161B26] font-medium flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#8C6418]" />
                      {d.landmark}
                    </span>
                    <span className="text-xs font-medium text-[#4B5563]">{d.estimate}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-[#E5DFD3] shadow-sm bg-[#FAF8F4]">
              <iframe
                title="Kompally North Hyderabad Location Map"
                src="https://www.google.com/maps?q=Kompally+Gundlapochampally+Hyderabad&output=embed"
                width="100%"
                height="400"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>

        {/* SECTION 6: BUYER DUE DILIGENCE & FAQs */}
        <section className="py-16 lg:py-20 bg-[#FAF8F4]">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 space-y-12">
            <div className="text-center space-y-2 max-w-2xl mx-auto">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8C6418] font-semibold">
                Buyer Advisory &amp; Documentation
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#161B26]">
                Frequently Asked Questions
              </h2>
            </div>

            <Accordion type="single" collapsible className="space-y-3">
              {PRESTIGE_KOMPALLY_FAQS.map((faq, idx) => (
                <AccordionItem
                  key={idx}
                  value={`faq-${idx}`}
                  className="rounded-xl border border-[#E5DFD3] bg-white px-6"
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

            {/* Clean Collapsible / Low-Noise Due-Diligence Checklist */}
            <details className="rounded-2xl border border-[#E5DFD3] bg-white p-6 group">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm font-semibold text-[#161B26]">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#8C6418]" />
                  Verification Status &amp; Statutory Documents Checklist (Updated 26 Dec 2026)
                </span>
                <span className="text-xs text-[#8C6418] group-open:hidden">View Checklist +</span>
                <span className="text-xs text-[#8C6418] hidden group-open:inline">Hide −</span>
              </summary>

              <div className="mt-5 pt-5 border-t border-[#EDE8DD] grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-[#161B26] uppercase tracking-wider text-[11px]">
                    Primary-Source Verification Summary
                  </div>
                  <div className="divide-y divide-[#F0ECE2] border border-[#EDE8DD] rounded-xl overflow-hidden">
                    {PRESTIGE_KOMPALLY_VERIFICATION_MATRIX.map((row) => (
                      <div key={row.item} className="p-3 bg-[#FAF8F4]/60 flex flex-col gap-0.5">
                        <span className="font-medium text-[#161B26]">{row.item}</span>
                        <span className="text-[#4B5563]">{row.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-[#161B26] uppercase tracking-wider text-[11px]">
                    Documents to Confirm Prior to Booking
                  </div>
                  <ul className="space-y-2">
                    {PRESTIGE_KOMPALLY_REQUIRED_DOCS.map((doc) => (
                      <li
                        key={doc}
                        className="p-2.5 rounded-lg bg-[#FAF8F4] border border-[#EDE8DD] text-[#374151] flex items-center gap-2"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#8C6418] shrink-0" />
                        <span>{doc}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 flex flex-wrap gap-4">
                    <a
                      href={PRESTIGE_KOMPALLY_PROJECT.officialSources.reraPortal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#8C6418] hover:underline font-semibold inline-flex items-center gap-1"
                    >
                      TG RERA Portal <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={PRESTIGE_KOMPALLY_PROJECT.officialSources.developerWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#8C6418] hover:underline font-semibold inline-flex items-center gap-1"
                    >
                      Prestige Corporate Website <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </details>
          </div>
        </section>

        {/* SECTION 7: PRIVATE CONSULTATION CARD (Warm Architectural Charcoal Contrast) */}
        <section id="enquiry-section" className="py-16 lg:py-20 bg-[#161B26] text-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="text-xs uppercase tracking-[0.2em] text-[#E5C67E] font-semibold">
                Naani Projects Private Desk
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-white leading-tight">
                Receive Official Brochures &amp; Launch Alerts
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">
                Register your interest to receive verified Prestige Kompally floor plans, statutory TG RERA updates, and side-by-side North Hyderabad comparisons as documents are published.
              </p>

              <div className="pt-2 space-y-3 text-xs text-stone-300">
                <a
                  href={`tel:+91${NAANI_PHONE}`}
                  className="call-btn flex items-center gap-2.5 text-sm font-semibold text-[#E5C67E] hover:text-white transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span>+91 94939 43946</span>
                </a>
                <div className="flex items-center gap-4 pt-1">
                  <a
                    href="https://www.instagram.com/our_naani/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#E5C67E] transition-colors"
                  >
                    <Instagram className="w-4 h-4" /> @our_naani
                  </a>
                  <a
                    href="https://www.youtube.com/@Our_Naani"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#E5C67E] transition-colors"
                  >
                    <Youtube className="w-4 h-4" /> @Our_Naani
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white text-[#161B26] rounded-2xl p-6 sm:p-8 shadow-xl">
              {formSubmitted ? (
                <div className="py-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#1C6E4C]/10 text-[#1C6E4C] flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6" />
                  </div>
                  <h3 className="font-serif text-2xl font-medium">Request Received</h3>
                  <p className="text-sm text-[#4B5563] max-w-md mx-auto">
                    Thank you. Our North Hyderabad advisory desk will share verified updates and official documents as soon as released.
                  </p>
                  <div className="pt-2">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1C6E4C] text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Continue on WhatsApp</span>
                    </a>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="pk-name" className="block text-xs font-semibold text-[#374151] mb-1">
                        Full Name *
                      </label>
                      <input
                        id="pk-name"
                        type="text"
                        required
                        placeholder="Your name"
                        value={formData.name}
                        onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                        className="w-full h-11 rounded-lg border border-[#D6CFC2] bg-[#FAF8F4] px-3.5 text-sm text-[#161B26] focus:border-[#C99A3B] outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="pk-phone" className="block text-xs font-semibold text-[#374151] mb-1">
                        Phone / WhatsApp *
                      </label>
                      <input
                        id="pk-phone"
                        type="tel"
                        required
                        placeholder="10-digit mobile number"
                        value={formData.phone}
                        onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                        className="w-full h-11 rounded-lg border border-[#D6CFC2] bg-[#FAF8F4] px-3.5 text-sm text-[#161B26] focus:border-[#C99A3B] outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="pk-config" className="block text-xs font-semibold text-[#374151] mb-1">
                        Preferred Residence
                      </label>
                      <select
                        id="pk-config"
                        value={formData.configuration}
                        onChange={(e) => setFormData((p) => ({ ...p, configuration: e.target.value }))}
                        className="w-full h-11 rounded-lg border border-[#D6CFC2] bg-[#FAF8F4] px-3 text-sm text-[#161B26] focus:border-[#C99A3B] outline-none"
                      >
                        <option>2 BHK (Indicative ₹94.6L+)</option>
                        <option>2.5 BHK (Indicative ₹1.12 Cr+)</option>
                        <option>3 BHK (Indicative ₹1.25 Cr+)</option>
                        <option>3.5 BHK (Indicative ₹1.94 Cr+)</option>
                        <option>4 BHK (Indicative ₹2.48 Cr+)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pk-query" className="block text-xs font-semibold text-[#374151] mb-1">
                        Enquiry Type
                      </label>
                      <select
                        id="pk-query"
                        value={formData.queryType}
                        onChange={(e) => setFormData((p) => ({ ...p, queryType: e.target.value }))}
                        className="w-full h-11 rounded-lg border border-[#D6CFC2] bg-[#FAF8F4] px-3 text-sm text-[#161B26] focus:border-[#C99A3B] outline-none"
                      >
                        <option>Brochure &amp; Official Price Sheet Alerts</option>
                        <option>Request Floor Plans</option>
                        <option>Schedule a Discussion</option>
                        <option>Compare Kompally Communities</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#4B5563] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.consent}
                      onChange={(e) => setFormData((p) => ({ ...p, consent: e.target.checked }))}
                      className="mt-0.5 rounded border-[#D6CFC2]"
                    />
                    <span>
                      I agree to receive verified project updates and consultation from Naani Projects (+91 94939 43946).
                    </span>
                  </label>

                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-7 py-3 rounded-full bg-[#C99A3B] hover:bg-[#B8892C] text-[#141923] font-semibold text-sm transition-colors"
                    >
                      {submitting ? "Sending..." : "Request Project Details"}
                    </button>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="whatsapp-btn inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#D6CFC2] hover:bg-[#FAF8F4] text-[#161B26] text-xs font-semibold transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-[#1C6E4C]" />
                      <span>WhatsApp Desk</span>
                    </a>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 8: SIMILAR NORTH HYDERABAD COMMUNITIES */}
        <section className="py-14 bg-white border-b border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
              <div>
                <span className="text-xs uppercase tracking-[0.18em] text-[#8C6418] font-semibold">
                  North Hyderabad Portfolio
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#161B26] mt-0.5">
                  Other Kompally Communities
                </h2>
              </div>
              <Link
                to="/projects-in-kompally"
                className="text-xs font-semibold text-[#8C6418] hover:text-[#161B26] inline-flex items-center gap-1"
              >
                <span>View All Kompally Projects</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  to: "/projects/sunyuga-vantara",
                  area: "Dullapally · Kompally",
                  name: "Sunyuga Vantara",
                  meta: "6.5 Acres · 3 Towers · 2, 2.5 & 3 BHK",
                },
                {
                  to: "/projects/aparna-serenity",
                  area: "Kompally",
                  name: "Aparna Serenity",
                  meta: "22.45 Acres · G+9 · Ready to Move",
                },
                {
                  to: "/projects/vasavi-avasa-kompally",
                  area: "Kompally",
                  name: "Vasavi Avasa",
                  meta: "North Hyderabad Apartments",
                },
                {
                  to: "/projects/bhuvi-by-vasavi-kompally",
                  area: "Kompally",
                  name: "Bhuvi by Vasavi",
                  meta: "Plotted & Villa Corridor",
                },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="p-5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] hover:border-[#C99A3B] hover:bg-white transition-all group"
                >
                  <div className="text-[11px] uppercase tracking-wider text-[#8C6418] font-semibold">
                    {item.area}
                  </div>
                  <div className="font-serif text-lg font-medium text-[#161B26] mt-1 group-hover:text-[#8C6418] transition-colors flex items-center justify-between">
                    <span>{item.name}</span>
                    <Building2 className="w-4 h-4 text-[#C99A3B]" />
                  </div>
                  <div className="text-xs text-[#6B7280] mt-1">{item.meta}</div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SUBTLE FOOTER DISCLAIMER (Clean Placement Per User Preference) */}
        <footer className="py-6 bg-[#F3EFE6] text-[#57534E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 text-[11px] leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="max-w-5xl">
              <strong className="font-semibold text-[#161B26]">*Disclaimer: </strong>
              {PRESTIGE_KOMPALLY_DISCLAIMER}
            </p>
            <span className="shrink-0 text-[#6B7280]">
              Research Date: {PRESTIGE_KOMPALLY_PROJECT.researchDate}
            </span>
          </div>
        </footer>
      </div>

      {/* NATIVE ACCESSIBLE <dialog> LIGHTBOX (Modern Web Guidance) */}
      <dialog
        ref={lightboxRef}
        aria-labelledby="pk-lightbox-title"
        onPointerDown={(e) => {
          const dlg = lightboxRef.current;
          if (dlg) pointerDownOutsideRef.current = isOutsideDialog(e, dlg);
        }}
        onPointerUp={(e) => {
          const dlg = lightboxRef.current;
          if (dlg && pointerDownOutsideRef.current && isOutsideDialog(e, dlg)) {
            closeLightbox();
          }
          pointerDownOutsideRef.current = false;
        }}
        className="pk-lightbox m-auto max-w-5xl w-[calc(100%-2rem)] rounded-2xl border border-[#E5DFD3] bg-[#141923] p-4 sm:p-6 text-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h1 id="pk-lightbox-title" className="text-sm sm:text-base font-medium text-white">
            {currentVisual.label}
          </h1>
          <button
            type="button"
            autoFocus
            onClick={closeLightbox}
            aria-label="Close visual preview"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <img
          src={currentVisual.src}
          alt={currentVisual.alt}
          className="w-full max-h-[72vh] object-contain rounded-xl bg-black/40"
        />
        <p className="text-xs text-stone-300 mt-3 text-center">{currentVisual.caption}</p>
      </dialog>

      {/* MOBILE STICKY ACTION BAR */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5DFD3] p-2.5 px-4 shadow-2xl flex items-center justify-between gap-3">
        <a
          href={`tel:+91${NAANI_PHONE}`}
          className="call-btn flex-1 py-2.5 px-3 rounded-full border border-[#D6CFC2] text-[#161B26] font-semibold text-xs flex items-center justify-center gap-1.5"
        >
          <Phone className="w-3.5 h-3.5 text-[#8C6418]" />
          <span>Call</span>
        </a>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp-btn flex-1 py-2.5 px-3 rounded-full bg-[#1C6E4C] text-white font-semibold text-xs flex items-center justify-center gap-1.5"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={() => openPopup("Mobile Sticky Bar", PRESTIGE_KOMPALLY_PROJECT.name)}
          className="flex-1 py-2.5 px-3 rounded-full bg-[#C99A3B] text-[#141923] font-semibold text-xs flex items-center justify-center gap-1.5"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Enquire</span>
        </button>
      </div>

      {/* Global Auto Popup (6s), CTA Popup, and Mid/End Scroll Popup */}
      <LeadCapturePopup
        open={open}
        onOpenChange={setOpen}
        source={source}
        projectName={projectName || PRESTIGE_KOMPALLY_PROJECT.name}
      />
      <ScrollTriggerPopup projectName={PRESTIGE_KOMPALLY_PROJECT.name} />
    </>
  );
}
