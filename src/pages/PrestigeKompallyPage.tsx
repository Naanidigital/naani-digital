import React, { useEffect, useState } from "react";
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
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FileCheck2,
  FileText,
  Info,
  Instagram,
  Layers,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
  Youtube,
} from "lucide-react";

// Clearly labeled illustrative architectural concept visuals (official developer renders awaited)
import townshipConceptImg from "@/assets/prestige-kompally/township-concept-illustrative.jpg";
import clubhouseConceptImg from "@/assets/prestige-kompally/clubhouse-concept-illustrative.jpg";

type GallerySlide = {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  kind: "image" | "corridor-schematic";
  src?: string;
  alt?: string;
};

const SHOWCASE_SLIDES: GallerySlide[] = [
  {
    id: "township-concept",
    category: "Illustrative Concept · Unverified",
    title: "High-Rise Residential Township Concept",
    subtitle:
      "Illustrative visualization only (NOT an actual Prestige Kompally render). Advertised scale: ~40 acres, 12 towers (2B+3P+48–50 floors), ~80% open space.",
    kind: "image",
    src: townshipConceptImg,
    alt: "Illustrative architectural concept of a high-rise residential township in North Hyderabad (official Prestige Kompally renders awaited)",
  },
  {
    id: "clubhouse-concept",
    category: "Illustrative Concept · Unverified",
    title: "Clubhouse & Courtyard Lifestyle Concept",
    subtitle:
      "Illustrative pavilion concept (NOT an actual project render). Third-party listings advertise an ~2 lakh sq.ft. clubhouse, pool deck, sports courts, and central gardens.",
    kind: "image",
    src: clubhouseConceptImg,
    alt: "Illustrative architectural concept of a modern residential clubhouse and landscaped courtyard",
  },
  {
    id: "corridor-schematic",
    category: "Corridor Schematic · NH-44",
    title: "Kompally – Gundlapochampally Connectivity Overview",
    subtitle:
      "Indicative marketing location estimates along NH-44 near Suchitra Junction, Bolarum (~4–6 km), HITEC City (~19 km), and ORR access.",
    kind: "corridor-schematic",
  },
];

export default function PrestigeKompallyPage() {
  const [activeVisual, setActiveVisual] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const { open, setOpen, source, projectName, openPopup } = useLeadPopup(
    PRESTIGE_KOMPALLY_PROJECT.name
  );

  // Inline bottom consultation form state (Sunyuga Vantara pattern)
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    configuration: "3 BHK (Indicative ₹1.25 Cr+)",
    queryType: "Verified Updates & Official Price Sheet",
    consent: false,
  });
  const [formSubmitted, setFormSubmitted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  // Usual 6-second auto popup matching ProjectDetailDynamic behavior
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
  const currentSlide = SHOWCASE_SLIDES[activeVisual] || SHOWCASE_SLIDES[0];

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || formData.phone.replace(/\D/g, "").length < 10) {
      alert("Please enter your name and a valid 10-digit mobile number.");
      return;
    }
    if (!formData.consent) {
      alert("Please confirm your consent to receive verified updates as documents become available.");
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
        leadSource: `Prestige Kompally Inline Form (${formData.queryType}) [Consent Given: true]`,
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
        keywords="Prestige Kompally, Prestige Kompally Hyderabad, Prestige Kompally price, Prestige Kompally floor plans, Kompally apartments, North Hyderabad residential projects"
        robots={isPubliclyApproved ? "index,follow" : "noindex,nofollow"}
        structuredData={structuredData}
      />

      <div className="min-h-screen bg-[#070b14] text-slate-100 font-sans selection:bg-amber-500/30 selection:text-amber-200 pt-16">
        {/* Top Sticky Breadcrumb & RERA Verification Status Bar */}
        <section className="border-b border-slate-800/80 bg-[#090e1c]/90 backdrop-blur-md sticky top-16 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-slate-400 flex-wrap">
              <Link to="/" className="hover:text-amber-400 transition-colors">Home</Link>
              <span>/</span>
              <Link to="/projects" className="hover:text-amber-400 transition-colors">Projects</Link>
              <span>/</span>
              <Link to="/projects-in-kompally" className="hover:text-amber-400 transition-colors">Kompally</Link>
              <span>/</span>
              <span className="text-amber-400 font-medium">{PRESTIGE_KOMPALLY_PROJECT.name}</span>
            </nav>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-xs font-semibold">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>TG RERA: {PRESTIGE_KOMPALLY_PROJECT.reraStatus}</span>
              </span>
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-amber-300 border border-amber-500/30 text-xs font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Verified: {PRESTIGE_KOMPALLY_PROJECT.researchDate}</span>
              </span>
            </div>
          </div>
        </section>

        {/* HERO SHOWCASE SECTION (Sunyuga Vantara Design Pattern) */}
        <section id="hero-section" className="relative pt-8 pb-14 lg:py-14 overflow-hidden border-b border-slate-800/80">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-gradient-to-tr from-amber-500/10 to-emerald-500/10 blur-[120px] pointer-events-none rounded-full" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            {/* Project Header Title */}
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold uppercase tracking-wider mb-3">
                <Clock className="w-3.5 h-3.5" />
                <span>{PRESTIGE_KOMPALLY_PROJECT.projectStatus} · NH-44 North Hyderabad</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
                {PRESTIGE_KOMPALLY_PROJECT.name} –{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-amber-500">
                  2, 2.5, 3, 3.5 &amp; 4 BHK Apartments
                </span>{" "}
                in Kompally, Hyderabad
              </h1>
              <p className="mt-2.5 text-base sm:text-lg text-slate-300 max-w-4xl">
                Proposed high-rise residential development marketed along the Kompally–Gundlapochampally NH-44 corridor by{" "}
                <strong className="text-white">{PRESTIGE_KOMPALLY_PROJECT.developer}</strong> — preliminary third-party specs cite ~40 acres, 12 towers, and 6,000+ homes, while TG RERA and developer confirmations remain pending.
              </p>
            </div>

            {/* Main Visuals & Key Specs Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Visual Showcase Carousel & Lightbox */}
              <div className="lg:col-span-7 space-y-4">
                <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-2xl group">
                  {currentSlide.kind === "image" && currentSlide.src ? (
                    <>
                      <img
                        src={currentSlide.src}
                        alt={currentSlide.alt || currentSlide.title}
                        className="w-full h-[340px] sm:h-[440px] object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/30 to-transparent" />
                    </>
                  ) : (
                    <div className="w-full h-[340px] sm:h-[440px] bg-gradient-to-br from-[#0b1326] via-[#090e1c] to-slate-950 p-6 sm:p-8 flex flex-col justify-between">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <Compass className="w-4 h-4" /> NH-44 North Hyderabad Corridor
                        </span>
                        <span className="text-slate-400">Indicative Distances</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-auto py-4">
                        {PRESTIGE_KOMPALLY_DISTANCES.slice(0, 6).map((d) => (
                          <div
                            key={d.landmark}
                            className="p-3 rounded-xl bg-slate-900/90 border border-slate-800"
                          >
                            <div className="text-[11px] text-slate-400">{d.landmark}</div>
                            <div className="text-xs sm:text-sm font-bold text-amber-300 mt-1">
                              {d.estimate}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Marketing-site distance estimates; verify peak-hour commute times independently.
                      </div>
                    </div>
                  )}

                  {/* Top Category Badge */}
                  <div className="absolute top-4 left-4">
                    <span className="px-3 py-1 rounded-lg bg-slate-900/85 backdrop-blur-md border border-amber-500/30 text-amber-300 text-xs font-semibold">
                      {currentSlide.category}
                    </span>
                  </div>

                  {/* Fullscreen Expand Button */}
                  {currentSlide.kind === "image" && (
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="absolute top-4 right-4 p-2 rounded-lg bg-slate-900/80 backdrop-blur-md border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                      title="View Fullscreen"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  )}

                  {/* Bottom Caption Overlay */}
                  {currentSlide.kind === "image" && (
                    <div className="absolute bottom-4 left-4 right-4">
                      <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
                        {currentSlide.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 mt-1">
                        {currentSlide.subtitle}
                      </p>
                    </div>
                  )}
                </div>

                {/* 3 Thumbnail Switchers */}
                <div className="grid grid-cols-3 gap-3">
                  {SHOWCASE_SLIDES.map((item, idx) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => setActiveVisual(idx)}
                      className={`relative rounded-xl overflow-hidden border text-left p-1.5 transition-all ${
                        activeVisual === idx
                          ? "border-amber-400 ring-2 ring-amber-400/20 bg-slate-800/80"
                          : "border-slate-800 hover:border-slate-700 bg-slate-900/60"
                      }`}
                    >
                      {item.kind === "image" && item.src ? (
                        <img
                          src={item.src}
                          alt={item.alt || item.title}
                          className="w-full h-16 sm:h-20 object-cover rounded-lg"
                        />
                      ) : (
                        <div className="w-full h-16 sm:h-20 rounded-lg bg-slate-950 border border-slate-800 flex flex-col items-center justify-center text-amber-400">
                          <Compass className="w-5 h-5" />
                          <span className="text-[10px] font-semibold mt-1">NH-44 Map Specs</span>
                        </div>
                      )}
                      <div className="mt-1 px-1 text-[11px] font-semibold text-slate-200 truncate">
                        {item.title}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Explicit Mandatory Website Disclaimer Banner */}
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-100 leading-relaxed">
                    <strong className="text-amber-300">Important Verification Notice: </strong>
                    {PRESTIGE_KOMPALLY_DISCLAIMER}
                  </p>
                </div>
              </div>

              {/* Right Column: Pricing Card + Project Parameters At A Glance (Matching Image 2) */}
              <div className="lg:col-span-5 space-y-5">
                {/* Pricing & Enquiries Card */}
                <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/80 to-slate-950 p-6 shadow-xl relative overflow-hidden">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs uppercase tracking-wider font-semibold text-amber-400">
                      Advertised Indicative Pricing
                    </span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      Verification Pending
                    </span>
                  </div>
                  <div className="mt-3">
                    <div className="text-2xl sm:text-3xl font-black text-white">
                      ₹94.6 Lakh – ₹2.49 Cr*
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      *Third-party advertised base range (excludes floor-rise, parking, clubhouse, corpus, GST &amp; registration). Official Prestige Group cost sheet pending.
                    </p>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap gap-2.5 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> 2, 2.5, 3, 3.5 &amp; 4 BHK
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> 1,100 – 2,900 sq.ft. (Adv.)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Pre-Launch Enquiry Desk
                    </span>
                  </div>

                  {/* Primary 2 CTAs (Sunyuga style) */}
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openPopup("Enquire Now CTA", PRESTIGE_KOMPALLY_PROJECT.name)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition-all shadow-lg shadow-amber-500/20"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Enquire Now</span>
                    </button>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="whatsapp-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm transition-all"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp Enquiry</span>
                    </a>
                  </div>

                  {/* Required Quick Action CTAs */}
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openPopup("Request Floor Plans CTA", PRESTIGE_KOMPALLY_PROJECT.name)
                      }
                      className="py-2 px-2 rounded-lg border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-200 font-semibold text-[11px] transition-colors"
                    >
                      Request Floor Plans
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openPopup("Get Latest Price CTA", PRESTIGE_KOMPALLY_PROJECT.name)
                      }
                      className="py-2 px-2 rounded-lg border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-200 font-semibold text-[11px] transition-colors"
                    >
                      Get Latest Price
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openPopup("Schedule a Discussion CTA", PRESTIGE_KOMPALLY_PROJECT.name)
                      }
                      className="py-2 px-2 rounded-lg border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-amber-300 font-semibold text-[11px] transition-colors"
                    >
                      Schedule a Discussion
                    </button>
                  </div>
                </div>

                {/* Project Parameters At A Glance (2x4 Grid matching Image 2) */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-400" />
                    <span>Project Parameters At A Glance (Advertised)</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">Advertised Land Parcel</div>
                      <div className="text-sm font-bold text-white mt-0.5">~40 Acres (Unverified)</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">Proposed Towers</div>
                      <div className="text-sm font-bold text-white mt-0.5">12 Towers (Unverified)</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">Tower Structure</div>
                      <div className="text-sm font-bold text-white mt-0.5">2B+3P+48–50 Floors</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">Advertised Units</div>
                      <div className="text-sm font-bold text-white mt-0.5">6,000+ (Unverified)</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">Advertised Clubhouse</div>
                      <div className="text-sm font-bold text-white mt-0.5">~2 Lakh Sq.Ft.</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">Open Space Target</div>
                      <div className="text-sm font-bold text-white mt-0.5">~80% (Unverified)</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">TG RERA Status</div>
                      <div className="text-sm font-bold text-rose-300 mt-0.5">Verification Pending</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <div className="text-slate-400">Possession Target</div>
                      <div className="text-sm font-bold text-white mt-0.5">Dec 2030 (Unconfirmed)</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* VISION & PROJECT OVERVIEW SECTION (Image 2 Section 2) */}
        <section id="overview" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-5">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Project Overview &amp; Research Audit
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                  North Hyderabad Township Proposal Along Kompally – NH-44
                </h2>
                <div className="text-sm sm:text-base text-slate-300 space-y-4 leading-relaxed">
                  <p>
                    <strong>Prestige Kompally</strong> is currently marketed by third-party project portals as a proposed high-rise gated community near <strong>NH-44 and Suchitra Junction</strong> in the Kompally–Gundlapochampally belt. Published promotional specs cite roughly 40 acres, 12 high-rise towers (2B+3P+48–50 floors), over 6,000 apartments across 2 to 4 BHK layouts, and an advertised December 2030 possession target.
                  </p>
                  <p>
                    To keep buyer expectations grounded, Naani Projects separates preliminary marketing from verified filings: while a <strong>January 2026 Prestige Group investor call transcript</strong> confirmed a land tie-up in Kompally (estimating 6–9 months for statutory approvals), the company&apos;s <strong>Q2 FY27 investor presentation</strong> listed other Hyderabad pipeline launches without separately naming Prestige Kompally.
                  </p>
                  <p>
                    Accordingly, buyers should treat the figures below as preliminary third-party indicators only and review official <strong>TG RERA</strong> and <strong>Prestige Group corporate disclosures</strong> before committing funds.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-2xl font-black text-amber-400">~80%</div>
                    <div className="text-xs text-slate-400 mt-1">Advertised Open Space (Unverified)</div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-2xl font-black text-amber-400">12 Towers</div>
                    <div className="text-xs text-slate-400 mt-1">2B+3P+48–50F Proposed Structure</div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-2xl font-black text-amber-400">~2 Lakh Sft</div>
                    <div className="text-xs text-slate-400 mt-1">Advertised Clubhouse Footprint</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                  <img
                    src={clubhouseConceptImg}
                    alt="Illustrative concept of modern multi-level residential clubhouse pavilion"
                    className="w-full h-[380px] object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5">
                    <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-semibold uppercase">
                      Illustrative Concept Only
                    </span>
                    <h4 className="text-lg font-bold text-white mt-1.5">
                      Proposed Clubhouse &amp; Recreation Lifestyle
                    </h4>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Visual concept shown for layout context; official Prestige Group renders and sanctioned clubhouse drawings are awaited.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CONFIGURATIONS & INDICATIVE PRICING SECTION */}
        <section id="configurations" className="py-16 border-b border-slate-800/80 bg-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-3xl mx-auto">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Third-Party Advertised Configurations
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                2, 2.5, 3, 3.5 &amp; 4 BHK Sizes and Indicative Base Rates
              </h2>
              <p className="text-sm text-slate-300 mt-2">
                Source:{" "}
                <a
                  href={PRESTIGE_KOMPALLY_PROJECT.officialSources.thirdPartyPriceList}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline"
                >
                  Published project marketing price list
                </a>
                . Approximate entry rates divide starting price by minimum advertised size and do not represent official Prestige Group cost sheets.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5">
              {PRESTIGE_KOMPALLY_CONFIGURATIONS.map((row) => (
                <div
                  key={row.configuration}
                  className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex flex-col justify-between hover:border-amber-500/40 transition-all shadow-lg"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold uppercase">
                      <span>{row.configuration}</span>
                      <span>Unverified</span>
                    </div>
                    <div className="text-xl font-black text-white mt-2">
                      {row.advertisedStartingPrice}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Approx. {row.approxEntryRate}
                    </div>
                    <div className="mt-4 pt-4 border-t border-slate-800 text-xs text-slate-300 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Advertised Size:</span>
                        <span className="font-semibold text-white">{row.advertisedSize}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openPopup(`Config Card (${row.configuration})`, PRESTIGE_KOMPALLY_PROJECT.name)
                    }
                    className="mt-5 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-white font-bold text-xs transition-colors"
                  >
                    <span>Request {row.configuration} Sheet</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Additional Cost Factors */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <Info className="w-4 h-4" />
                <span>Do Not Treat Base Prices as Final Cost — Additional Charges to Verify</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs text-slate-300">
                {PRESTIGE_KOMPALLY_ADDITIONAL_COSTS.map((cost) => (
                  <div
                    key={cost}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950/70 border border-slate-800"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{cost}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ADVERTISED AMENITIES SECTION */}
        <section id="amenities" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-10">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Proposed Facilities
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Advertised Clubhouse &amp; Township Amenities
              </h2>
              <p className="text-sm text-slate-300 mt-2">
                Listed below from preliminary marketing disclosures (~2 lakh sq.ft. clubhouse / ~80% open space); all facilities require confirmation against the final sanctioned master plan.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {PRESTIGE_KOMPALLY_AMENITIES.map((group) => (
                <div
                  key={group.category}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{group.category}</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* LOCATION ADVANTAGES & BUYER PROFILE */}
        <section id="location" className="py-16 border-b border-slate-800/80 bg-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Location &amp; Connectivity
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                  Kompally – Gundlapochampally NH-44 Growth Corridor
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Situated along NH-44 near Suchitra Junction, the corridor appeals to families anchored in North Hyderabad &amp; Secunderabad and buyers evaluating spacious 3 &amp; 4 BHK gated communities. If you commute daily to HITEC City or Financial District, benchmark live peak-hour travel times before deciding.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {PRESTIGE_KOMPALLY_DISTANCES.map((d) => (
                    <div
                      key={d.landmark}
                      className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <span className="text-slate-300 font-medium">{d.landmark}</span>
                      <span className="text-amber-400 font-bold shrink-0">{d.estimate}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
                <iframe
                  title="Kompally North Hyderabad Corridor Map"
                  src="https://www.google.com/maps?q=Kompally+Gundlapochampally+Hyderabad&output=embed"
                  width="100%"
                  height="380"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>
        </section>

        {/* PRIMARY-SOURCE VERIFICATION & REQUIRED DOCUMENTS */}
        <section id="verification" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Verification Matrix */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                  <ShieldCheck className="w-5 h-5" />
                  <span>Primary-Source Verification Matrix (26 December 2026)</span>
                </div>
                <a
                  href={PRESTIGE_KOMPALLY_PROJECT.officialSources.reraPortal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-amber-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>Check TG RERA</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden text-xs">
                {PRESTIGE_KOMPALLY_VERIFICATION_MATRIX.map((row) => (
                  <div
                    key={row.item}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 py-3 bg-slate-950/60"
                  >
                    <span className="font-semibold text-white">{row.item}</span>
                    <span
                      className={
                        row.verified ? "text-emerald-400 font-medium" : "text-amber-300"
                      }
                    >
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Required Official Documents */}
            <div className="lg:col-span-5 rounded-2xl border border-amber-500/30 bg-slate-900/60 p-6 space-y-4">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <FileCheck2 className="w-5 h-5" />
                <span>Documents Required Before Booking</span>
              </div>
              <p className="text-xs text-slate-300">
                Third-party websites do not establish official Prestige Group authorisation. Request these verified documents prior to booking:
              </p>
              <ul className="space-y-2 text-xs text-slate-300">
                {PRESTIGE_KOMPALLY_REQUIRED_DOCS.map((doc) => (
                  <li
                    key={doc}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950/70 border border-slate-800"
                  >
                    <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
              <a
                href={PRESTIGE_KOMPALLY_PROJECT.officialSources.developerWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline pt-1"
              >
                <span>Verify on Prestige Group Corporate Site</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* FAQs ACCORDION SECTION */}
        <section id="faqs" className="py-16 border-b border-slate-800/80 bg-[#070b14]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Buyer Due Diligence
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Frequently Asked Questions
              </h2>
            </div>
            <Accordion type="single" collapsible className="space-y-3">
              {PRESTIGE_KOMPALLY_FAQS.map((faq, idx) => (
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

        {/* INLINE CONSULTATION & VERIFIED UPDATES FORM (Image 2 Pattern) */}
        <section id="enquiry-section" className="py-16 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900 via-slate-900/90 to-slate-950 p-6 sm:p-10 shadow-2xl relative overflow-hidden">
              <div className="text-center max-w-xl mx-auto mb-8">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Direct Naani Projects Advisory
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  Get Verified Updates, Floor Plans &amp; Cost Sheet Alerts
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-2">
                  Register for transparent North Hyderabad comparisons and official Prestige Kompally documents once released by the developer.
                </p>
              </div>

              {formSubmitted ? (
                <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Enquiry Registered</h3>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                    Our advisor will notify you with official developer brochures, TG RERA filing updates, and unit-wise cost sheets once verified.
                  </p>
                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Chat on WhatsApp</span>
                    </a>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      placeholder="Your Full Name *"
                      value={formData.name}
                      onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                      className="w-full h-11 rounded-xl border border-slate-800 bg-slate-950/80 px-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
                    />
                    <input
                      type="tel"
                      placeholder="10-Digit Mobile / WhatsApp Number *"
                      value={formData.phone}
                      onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full h-11 rounded-xl border border-slate-800 bg-slate-950/80 px-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 outline-none"
                    />
                    <select
                      value={formData.configuration}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, configuration: e.target.value }))
                      }
                      className="w-full h-11 rounded-xl border border-slate-800 bg-slate-950/80 px-4 text-sm text-white focus:border-amber-500 outline-none"
                    >
                      <option>2 BHK (Indicative ₹94.6L+)</option>
                      <option>2.5 BHK (Indicative ₹1.12 Cr+)</option>
                      <option>3 BHK (Indicative ₹1.25 Cr+)</option>
                      <option>3.5 BHK (Indicative ₹1.94 Cr+)</option>
                      <option>4 BHK (Indicative ₹2.48 Cr+)</option>
                    </select>
                    <select
                      value={formData.queryType}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, queryType: e.target.value }))
                      }
                      className="w-full h-11 rounded-xl border border-slate-800 bg-slate-950/80 px-4 text-sm text-white focus:border-amber-500 outline-none"
                    >
                      <option>Verified Updates &amp; Official Price Sheet</option>
                      <option>Request Floor Plans (Once Sanctioned)</option>
                      <option>Compare Kompally Alternatives</option>
                      <option>Schedule Advisor Call</option>
                    </select>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-400 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={formData.consent}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, consent: e.target.checked }))
                      }
                      className="mt-0.5 rounded border-slate-700 bg-slate-900"
                    />
                    <span>
                      I understand that Prestige Kompally details are currently preliminary and agree to receive verified project updates from Naani Projects on phone/WhatsApp (+91 {NAANI_PHONE}).
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <div className="flex items-center gap-4 text-xs text-slate-400">
                      <a
                        href={`tel:+91${NAANI_PHONE}`}
                        className="hover:text-amber-400 inline-flex items-center gap-1.5 font-semibold"
                      >
                        <Phone className="w-3.5 h-3.5 text-amber-400" /> +91 94939 43946
                      </a>
                      <a
                        href="https://www.instagram.com/our_naani/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-amber-400 inline-flex items-center gap-1"
                      >
                        <Instagram className="w-3.5 h-3.5" /> @our_naani
                      </a>
                      <a
                        href="https://www.youtube.com/@Our_Naani"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-amber-400 inline-flex items-center gap-1"
                      >
                        <Youtube className="w-3.5 h-3.5" /> @Our_Naani
                      </a>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition-all shadow-lg shadow-amber-500/20"
                    >
                      {submitting ? "Submitting..." : "Submit Verified Update Request"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* SIMILAR NORTH HYDERABAD PROJECTS (Internal Linking like Image 2) */}
        <section className="py-16 bg-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Compare Verified Options
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-white">
                  Explore Other Kompally &amp; North Hyderabad Communities
                </h2>
              </div>
              <Link
                to="/projects-in-kompally"
                className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
              >
                <span>View All Kompally Projects</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <Link
                to="/projects/sunyuga-vantara"
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 hover:border-amber-400/40 transition-all group"
              >
                <div className="text-xs text-amber-400 font-bold uppercase">Dullapally · Kompally</div>
                <div className="text-base font-bold text-white mt-1 group-hover:text-amber-400 transition-colors">
                  Sunyuga Vantara
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  6.5 Acres · 3 Towers · TG RERA P02200009418
                </div>
              </Link>
              <Link
                to="/projects/aparna-serenity"
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 hover:border-amber-400/40 transition-all group"
              >
                <div className="text-xs text-amber-400 font-bold uppercase">Kompally</div>
                <div className="text-base font-bold text-white mt-1 group-hover:text-amber-400 transition-colors">
                  Aparna Serenity
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  22.45 Acres · G+9 Floors · Ready to Move
                </div>
              </Link>
              <Link
                to="/projects/vasavi-avasa-kompally"
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 hover:border-amber-400/40 transition-all group"
              >
                <div className="text-xs text-amber-400 font-bold uppercase">Kompally</div>
                <div className="text-base font-bold text-white mt-1 group-hover:text-amber-400 transition-colors">
                  Vasavi Avasa
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  North Hyderabad Residential Community
                </div>
              </Link>
              <Link
                to="/projects/bhuvi-by-vasavi-kompally"
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 hover:border-amber-400/40 transition-all group"
              >
                <div className="text-xs text-amber-400 font-bold uppercase">Kompally</div>
                <div className="text-base font-bold text-white mt-1 group-hover:text-amber-400 transition-colors">
                  Bhuvi by Vasavi
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Approved Plotted / Villa Corridor Options
                </div>
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* FULLSCREEN LIGHTBOX */}
      {lightboxOpen && currentSlide.kind === "image" && currentSlide.src && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-5xl w-full max-h-[90vh] flex flex-col items-center">
            <img
              src={currentSlide.src}
              alt={currentSlide.alt || currentSlide.title}
              className="max-h-[75vh] w-auto object-contain rounded-xl border border-slate-800 shadow-2xl"
            />
            <div className="mt-4 text-center">
              <h4 className="text-base font-bold text-white">{currentSlide.title}</h4>
              <p className="text-xs text-slate-400 mt-1">{currentSlide.subtitle}</p>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE STICKY ACTION BAR */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800 p-2.5 px-4 shadow-2xl flex items-center justify-between gap-3">
        <a
          href={`tel:+91${NAANI_PHONE}`}
          className="call-btn flex-1 py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5"
        >
          <Phone className="w-3.5 h-3.5 text-amber-400" />
          <span>Call</span>
        </a>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp-btn flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={() => openPopup("Mobile Sticky Bar", PRESTIGE_KOMPALLY_PROJECT.name)}
          className="flex-1 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20"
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
