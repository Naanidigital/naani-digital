import { Suspense, lazy, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import Index from "./pages/Index";
import LeadGateProvider from "./components/LeadGateProvider";

// Lazy load non-critical pages to reduce initial bundle
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage"));
const TridasaRisePage = lazy(() => import("./pages/TridasaRisePage"));
const ManAirportResidencyPage = lazy(() => import("./pages/ManAirportResidencyPage"));
const BrigadeGatewayNeopolis = lazy(() => import("./pages/BrigadeGatewayNeopolis"));
const TheCascadesNeopolisPage = lazy(() => import("./pages/TheCascadesNeopolisPage"));
const RiseWith9Page = lazy(() => import("./pages/RiseWith9Page"));
const LinqByRaghavaPage = lazy(() => import("./pages/LinqByRaghavaPage"));
const PrestigeGoldenGrovePage = lazy(() => import("./pages/PrestigeGoldenGrovePage"));
const JayconGatewayTirupatiPage = lazy(() => import("./pages/JayconGatewayTirupatiPage"));
const AspireSpacesA3Page = lazy(() => import("./pages/AspireSpacesA3Page"));
const SriSohoInteriorsPage = lazy(() => import("./pages/SriSohoInteriorsPage"));
const Team4AriaMiyapurPage = lazy(() => import("./pages/Team4AriaMiyapurPage"));
const RajapushpaSierraPage = lazy(() => import("./pages/RajapushpaSierraPage"));
const CandeurEterniaPage = lazy(() => import("./pages/CandeurEterniaPage"));
const GodrejKukatpallyPage = lazy(() => import("./pages/GodrejKukatpallyPage"));
const GodrejRegalPavilionPage = lazy(() => import("./pages/GodrejRegalPavilionPage"));
const GodrejEpoquePage = lazy(() => import("./pages/GodrejEpoquePage"));
const RaghavaHaloPage = lazy(() => import("./pages/RaghavaHaloPage"));
const ArithaDhanwinTowersPage = lazy(() => import("./pages/ArithaDhanwinTowersPage"));
const SanviKowsalyaVasudhaPage = lazy(() => import("./pages/SanviKowsalyaVasudhaPage"));
const SanviManidweepaShikaramPage = lazy(() => import("./pages/SanviManidweepaShikaramPage"));
const SanviKowsalyaAvaniPage = lazy(() => import("./pages/SanviKowsalyaAvaniPage"));
const NeoTowersPage = lazy(() => import("./pages/NeoTowersPage"));
const TrumpTowersHyderabadPage = lazy(() => import("./pages/TrumpTowersHyderabadPage"));
const CannyAravindamPage = lazy(() => import("./pages/CannyAravindamPage"));
const CandeurArboraPage = lazy(() => import("./pages/CandeurArboraPage"));
const AparnaSerenityPage = lazy(() => import("./pages/AparnaSerenityPage"));
const CybercityStoneRidgePage = lazy(() => import("./pages/CybercityStoneRidgePage"));
const VasaviAtlantisPage = lazy(() => import("./pages/VasaviAtlantisPage"));
const PavaniStarlitPage = lazy(() => import("./pages/PavaniStarlitPage"));
const PavaniFelicityPage = lazy(() => import("./pages/PavaniFelicityPage"));
const PavaniMiraiPage = lazy(() => import("./pages/PavaniMiraiPage"));
const UrbanriseOnCloud33Page = lazy(() => import("./pages/UrbanriseOnCloud33Page"));
const UrbanriseSkyHabitatPage = lazy(() => import("./pages/UrbanriseSkyHabitatPage"));
const SunyugaVantaraPage = lazy(() => import("./pages/SunyugaVantaraPage"));
const BrigadeKompallyPage = lazy(() => import("./pages/BrigadeKompallyPage"));
const CasagrandEvonPage = lazy(() => import("./pages/CasagrandEvonPage"));
const PrestigeKompallyPage = lazy(() => import("./pages/PrestigeKompallyPage"));
const ProjectDetailDynamic = lazy(() => import("./pages/ProjectDetailDynamic"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ThankYouPage = lazy(() => import("./pages/ThankYouPage"));
const ListYourPropertyPage = lazy(() => import("./pages/ListYourPropertyPage"));
const LocationHubPage = lazy(() => import("./pages/LocationHubPage"));
const BuilderHubPage = lazy(() => import("./pages/BuilderHubPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const OAuthConsentPage = lazy(() => import("./pages/OAuthConsentPage"));
const HyderabadHubPage = lazy(() => import("./pages/HyderabadHubPage"));
const BhkLandingPage = lazy(() => import("./pages/BhkLandingPage"));
const BuyerGuidePage = lazy(() => import("./pages/BuyerGuidePage"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage"));
const BlogIndexPage = lazy(() => import("./pages/BlogIndexPage"));
const BlogArticlePage = lazy(() => import("./pages/BlogArticlePage"));

// Lazy-loaded CRM Pages (Stage 1 Foundation & Stage 2 Inbox)
const CrmLoginPage = lazy(() => import("./pages/crm/CrmLoginPage").then(m => ({ default: m.CrmLoginPage })));
const CrmOverviewPage = lazy(() => import("./pages/crm/CrmOverviewPage").then(m => ({ default: m.CrmOverviewPage })));
const CrmLeadsPage = lazy(() => import("./pages/crm/CrmLeadsPage").then(m => ({ default: m.CrmLeadsPage })));
const CrmFollowUpsPage = lazy(() => import("./pages/crm/CrmFollowUpsPage").then(m => ({ default: m.CrmFollowUpsPage })));
const CrmSiteVisitsPage = lazy(() => import("./pages/crm/CrmSiteVisitsPage").then(m => ({ default: m.CrmSiteVisitsPage })));
const CrmRemindersPage = lazy(() => import("./pages/crm/CrmRemindersPage").then(m => ({ default: m.CrmRemindersPage })));
const CrmInteriorsPage = lazy(() => import("./pages/crm/CrmInteriorsPage").then(m => ({ default: m.CrmInteriorsPage })));
const CrmFinancePage = lazy(() => import("./pages/crm/CrmFinancePage").then(m => ({ default: m.CrmFinancePage })));
const CrmBusinessIntelligencePage = lazy(() => import("./pages/crm/CrmBusinessIntelligencePage").then(m => ({ default: m.CrmBusinessIntelligencePage })));
const CrmAnalyticsPage = lazy(() => import("./pages/crm/CrmAnalyticsPage").then(m => ({ default: m.CrmAnalyticsPage })));
const CrmInboxPage = lazy(() => import("./pages/crm/CrmInboxPage").then(m => ({ default: m.CrmInboxPage })));
const CrmCampaignsPage = lazy(() => import("./pages/crm/CrmCampaignsPage").then(m => ({ default: m.CrmCampaignsPage })));
const CrmSettingsPage = lazy(() => import("./pages/crm/CrmSettingsPage").then(m => ({ default: m.CrmSettingsPage })));
const CrmPublishingPage = lazy(() => import("./pages/crm/CrmPublishingPage").then(m => ({ default: m.CrmPublishingPage })));
const CrmProjectReviewPage = lazy(() => import("./pages/crm/CrmProjectReviewPage").then(m => ({ default: m.CrmProjectReviewPage })));
const CrmBlogListPage = lazy(() => import("./pages/crm/CrmBlogListPage").then(m => ({ default: m.CrmBlogListPage })));
const CrmBlogEditorPage = lazy(() => import("./pages/crm/CrmBlogEditorPage").then(m => ({ default: m.CrmBlogEditorPage })));

import { CrmAuthProvider } from "./contexts/CrmAuthContext";
import { CrmGuard } from "./components/crm/CrmGuard";
import { CrmLayout } from "./components/crm/CrmLayout";

import { isBuilderSeoSlug } from "./lib/seoSlug";
import MainLayout from "./components/layout/MainLayout";

const SeoHubRouter = () => {
  const { seoSlug = "" } = useParams<{ seoSlug: string }>();

  if (seoSlug.startsWith("projects-in-")) {
    const locationSlug = seoSlug.replace(/^projects-in-/, "");
    return <LocationHubPage locationSlugOverride={locationSlug} />;
  }

  if (isBuilderSeoSlug(seoSlug)) {
    return <BuilderHubPage builderSeoSlugOverride={seoSlug} />;
  }

  return <NotFound />;
};

// Minimal loading fallback
const PageLoader = () => {
  const isCrm = typeof window !== "undefined" && window.location.pathname.startsWith("/crm");
  return (
    <div className={`min-h-screen flex items-center justify-center ${isCrm ? "bg-[#F8FAFC]" : "bg-background"}`}>
      <div className={`w-8 h-8 border-2 border-t-transparent rounded-full animate-spin ${isCrm ? "border-[#0F172A]" : "border-primary"}`} />
    </div>
  );
};

// Apply consistent Light Mode theme class across all /crm/* routes (including portals & toasts)
const CrmThemeController = () => {
  const { pathname } = useLocation();
  const isCrm = pathname.startsWith("/crm");

  useEffect(() => {
    const root = document.documentElement;
    if (isCrm) {
      root.classList.add("crm-light-mode");
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    } else {
      root.classList.remove("crm-light-mode");
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    }
  }, [isCrm]);

  return null;
};

// Scroll to top on route change
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

import { PROJECT_PUBLICATION_GATES } from "./config/projectGates";

const isBrigadeKompallyAccessible = () => {
  if (PROJECT_PUBLICATION_GATES.brigadeKompally) return true;
  if (import.meta.env.DEV) return true;
  return false;
};

const isCasagrandEvonAccessible = () => {
  if (PROJECT_PUBLICATION_GATES.casagrandEvon) return true;
  if (import.meta.env.DEV) return true;
  return false;
};

const isPrestigeKompallyAccessible = () => {
  if (PROJECT_PUBLICATION_GATES.prestigeKompally) return true;
  if (import.meta.env.DEV || import.meta.env.VITE_STAGING_MODE === "true") return true;
  return false;
};

const App = () => (
  <BrowserRouter>
    <Toaster />
    <CrmThemeController />
    <ScrollToTop />
    <LeadGateProvider />
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Isolated CRM Staff Portal Routes */}
        <Route
          path="/crm/login"
          element={
            <CrmAuthProvider>
              <CrmLoginPage />
            </CrmAuthProvider>
          }
        />
        <Route
          path="/crm"
          element={
            <CrmAuthProvider>
              <CrmGuard />
            </CrmAuthProvider>
          }
        >
          <Route element={<CrmLayout />}>
            <Route index element={<CrmOverviewPage />} />
            <Route path="leads" element={<CrmLeadsPage />} />
            <Route path="inbox" element={<CrmInboxPage />} />
            <Route path="campaigns" element={<CrmCampaignsPage />} />
            <Route path="follow-ups" element={<CrmFollowUpsPage />} />
            <Route path="site-visits" element={<CrmSiteVisitsPage />} />
            <Route path="reminders" element={<CrmRemindersPage />} />
            <Route path="interiors" element={<CrmInteriorsPage />} />
            <Route path="finance" element={<CrmFinancePage />} />
            <Route path="business-intelligence" element={<CrmBusinessIntelligencePage />} />
            <Route path="analytics" element={<CrmAnalyticsPage />} />
            <Route path="publishing" element={<CrmPublishingPage />} />
            <Route path="publishing/:slug" element={<CrmProjectReviewPage />} />
            <Route path="blog" element={<CrmBlogListPage />} />
            <Route path="blog/:id" element={<CrmBlogEditorPage />} />
            <Route path="settings" element={<CrmSettingsPage />} />
          </Route>
        </Route>

        <Route element={<MainLayout />}>
          {/* Primary lowercase routes */}
          <Route path="/" element={<Index />} />
        <Route path="/about-us" element={<AboutPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact-us" element={<ContactPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/tridasa-rise" element={<TridasaRisePage />} />
        <Route path="/projects/man-airport-residency-4bhk-villas-near-me-tukkuguda-hyderabad" element={<ManAirportResidencyPage />} />
        <Route path="/projects/brigade-gateway-neopolis-kokapet-hyderabad" element={<BrigadeGatewayNeopolis />} />
        <Route path="/projects/the-cascades-neopolis" element={<TheCascadesNeopolisPage />} />
        <Route path="/projects/rise-with-9" element={<RiseWith9Page />} />
        <Route path="/projects/rise-with-9-neopolis-kokapet" element={<RiseWith9Page />} />
        <Route path="/projects/linq-by-raghava" element={<LinqByRaghavaPage />} />
        <Route path="/projects/linq-by-raghava-neopolis" element={<LinqByRaghavaPage />} />
        <Route path="/projects/prestige-golden-grove-hyderabad" element={<PrestigeGoldenGrovePage />} />
        <Route path="/projects/jaycon-gateway-tirupati" element={<JayconGatewayTirupatiPage />} />
        <Route path="/projects/aspire-spaces-a3-bachupally" element={<AspireSpacesA3Page />} />
        <Route path="/projects/sri-soho-interiors-designers-hyderabad" element={<SriSohoInteriorsPage />} />
        <Route path="/projects/team4-aria-miyapur-luxury-apartments-hyderabad" element={<Team4AriaMiyapurPage />} />
        <Route path="/projects/rajapushpa-sierra-tellapur-hyderabad" element={<RajapushpaSierraPage />} />
        <Route path="/projects/candeur-eternia-bachupally-hyderabad" element={<CandeurEterniaPage />} />
        <Route path="/projects/godrej-kukatpally-hyderabad" element={<GodrejKukatpallyPage />} />
        <Route path="/projects/godrej-regal-pavilion-rajendra-nagar-hyderabad" element={<GodrejRegalPavilionPage />} />
        <Route path="/projects/godrej-regal-pavilion" element={<Navigate to="/projects/godrej-regal-pavilion-rajendra-nagar-hyderabad" replace />} />
        <Route path="/projects/godrej-regal-pavilion-hyderabad" element={<Navigate to="/projects/godrej-regal-pavilion-rajendra-nagar-hyderabad" replace />} />
        <Route path="/projects/godrej-epoque-neopolis-kokapet" element={<GodrejEpoquePage />} />
        <Route path="/projects/godrej-epoque" element={<Navigate to="/projects/godrej-epoque-neopolis-kokapet" replace />} />
        <Route path="/projects/godrej-epoque-kokapet" element={<Navigate to="/projects/godrej-epoque-neopolis-kokapet" replace />} />
        <Route path="/projects/godrej-epoque-kokapet-hyderabad" element={<Navigate to="/projects/godrej-epoque-neopolis-kokapet" replace />} />
        <Route path="/projects/raghava-halo-kondapur-hyderabad" element={<RaghavaHaloPage />} />
        <Route path="/projects/aritha-gbr-dhanwin-towers-bowrampet-hyderabad" element={<ArithaDhanwinTowersPage />} />
        <Route path="/projects/sanvis-kowsalya-vasudha-mallampet" element={<SanviKowsalyaVasudhaPage />} />
        <Route path="/projects/sanvi-kowsalya-manidweepa-shikaram-bachupally" element={<SanviManidweepaShikaramPage />} />
        <Route path="/projects/sanvi-kowsalya-avani-kristareddypet" element={<SanviKowsalyaAvaniPage />} />
        <Route path="/projects/neo-towers-neopolis-kokapet" element={<NeoTowersPage />} />
        <Route path="/projects/neo-towers" element={<Navigate to="/projects/neo-towers-neopolis-kokapet" replace />} />
        <Route path="/projects/trump-towers-hyderabad-kokapet" element={<TrumpTowersHyderabadPage />} />
        <Route path="/projects/trump-towers-hyderabad" element={<Navigate to="/projects/trump-towers-hyderabad-kokapet" replace />} />
        <Route path="/projects/canny-aravindam" element={<CannyAravindamPage />} />
        <Route path="/projects/candeur-arbora" element={<CandeurArboraPage />} />
        <Route path="/projects/candeur-arbora-kukatpally" element={<Navigate to="/projects/candeur-arbora" replace />} />
        <Route path="/projects/aparna-serenity" element={<AparnaSerenityPage />} />
        <Route path="/projects/aparna-serenity-kompally" element={<Navigate to="/projects/aparna-serenity" replace />} />
        <Route path="/projects/cybercity-stone-ridge" element={<CybercityStoneRidgePage />} />
        <Route path="/projects/cybercity-stone-ridge-moosapet" element={<Navigate to="/projects/cybercity-stone-ridge" replace />} />
        <Route path="/projects/vasavi-atlantis" element={<VasaviAtlantisPage />} />
        <Route path="/projects/vasavi-atlantis-narsingi" element={<Navigate to="/projects/vasavi-atlantis" replace />} />
        <Route path="/projects/pavani-starlit-miyapur" element={<PavaniStarlitPage />} />
        <Route path="/projects/pavani-starlit" element={<Navigate to="/projects/pavani-starlit-miyapur" replace />} />
        <Route path="/projects/pavani-felicity-nizampet" element={<PavaniFelicityPage />} />
        <Route path="/projects/pavani-felicity" element={<Navigate to="/projects/pavani-felicity-nizampet" replace />} />
        <Route path="/projects/pavani-mirai-financial-district" element={<PavaniMiraiPage />} />
        <Route path="/projects/pavani-mirai" element={<Navigate to="/projects/pavani-mirai-financial-district" replace />} />
        <Route path="/projects/urbanrise-on-cloud-33-bachupally" element={<UrbanriseOnCloud33Page />} />
        <Route path="/projects/urbanrise-on-cloud-33" element={<Navigate to="/projects/urbanrise-on-cloud-33-bachupally" replace />} />
        <Route path="/projects/urbanrise-sky-habitat-miyapur" element={<UrbanriseSkyHabitatPage />} />
        <Route path="/projects/urbanrise-sky-habitat" element={<Navigate to="/projects/urbanrise-sky-habitat-miyapur" replace />} />
        <Route path="/projects/urbanrise-codename-sky-habitat" element={<Navigate to="/projects/urbanrise-sky-habitat-miyapur" replace />} />
        <Route path="/projects/sunyuga-vantara" element={<SunyugaVantaraPage />} />
        <Route path="/projects/sunyuga-vantara-kompally" element={<Navigate to="/projects/sunyuga-vantara" replace />} />
        <Route path="/projects/vantara-kompally" element={<Navigate to="/projects/sunyuga-vantara" replace />} />
        <Route
          path="/projects/brigade-kompally"
          element={isBrigadeKompallyAccessible() ? <BrigadeKompallyPage /> : <Navigate to="/projects" replace />}
        />
        <Route
          path="/projects/brigade-kompally-hyderabad"
          element={<Navigate to={isBrigadeKompallyAccessible() ? "/projects/brigade-kompally" : "/projects"} replace />}
        />
        <Route
          path="/projects/casagrand-evon-kompally"
          element={isCasagrandEvonAccessible() ? <CasagrandEvonPage /> : <Navigate to="/projects" replace />}
        />
        <Route
          path="/projects/casagrand-evon"
          element={<Navigate to={isCasagrandEvonAccessible() ? "/projects/casagrand-evon-kompally" : "/projects"} replace />}
        />
        <Route
          path="/projects/prestige-kompally"
          element={<PrestigeKompallyPage />}
        />
        {/* Dynamic catch-all for DB-driven projects (must come AFTER all custom project routes) */}
        <Route path="/projects/:slug" element={<ProjectDetailDynamic />} />
        {/* User-submitted property pages share the same renderer */}
        <Route path="/property/:slug" element={<ProjectDetailDynamic />} />
        <Route path="/thank-you" element={<ThankYouPage />} />
        <Route path="/list-your-property" element={<ListYourPropertyPage />} />
        <Route path="/post-property" element={<Navigate to="/list-your-property" replace />} />
        <Route path="/sell-property" element={<Navigate to="/list-your-property" replace />} />

        {/* Auth + OAuth consent for MCP / external clients */}
        <Route path="/login" element={<AuthPage />} />
        <Route path="/.lovable/oauth/consent" element={<OAuthConsentPage />} />

        {/* SEO Industry Architecture Routes */}
        <Route path="/hyderabad" element={<HyderabadHubPage />} />
        <Route path="/hyderabad/2-bhk-flats" element={<BhkLandingPage forcedType="bhk-2" />} />
        <Route path="/hyderabad/3-bhk-flats" element={<BhkLandingPage forcedType="bhk-3" />} />
        <Route path="/hyderabad/2-bhk" element={<BhkLandingPage forcedType="bhk-2" />} />
        <Route path="/hyderabad/3-bhk" element={<BhkLandingPage forcedType="bhk-3" />} />
        <Route path="/hyderabad/:locationSlug/:bhkSlug" element={<BhkLandingPage />} />
        <Route path="/guides/:guideSlug" element={<BuyerGuidePage />} />

        {/* Blog Routes (must precede /:seoSlug catch-all) */}
        <Route path="/blog" element={<BlogIndexPage />} />
        <Route path="/blog/:slug" element={<BlogArticlePage />} />

        {/* SEO hubs: location + builder landing pages */}
        <Route path="/projects-in-:locationSlug" element={<SeoHubRouter />} />
        <Route path="/:seoSlug" element={<SeoHubRouter />} />

        {/* 301-style redirects: legacy agency routes → /projects or /blog */}
        <Route path="/services" element={<Navigate to="/projects" replace />} />
        <Route path="/services/*" element={<Navigate to="/projects" replace />} />
        <Route path="/Services" element={<Navigate to="/projects" replace />} />
        <Route path="/portfolio" element={<Navigate to="/projects" replace />} />
        <Route path="/Portfolio" element={<Navigate to="/projects" replace />} />
        <Route path="/testimonials" element={<Navigate to="/projects" replace />} />
        <Route path="/Testimonials" element={<Navigate to="/projects" replace />} />
        <Route path="/blogs" element={<Navigate to="/blog" replace />} />
        <Route path="/blogs/*" element={<Navigate to="/blog" replace />} />

        {/* Case-insensitive aliases */}
        <Route path="/About-us" element={<Navigate to="/about-us" replace />} />
        <Route path="/Contact-us" element={<Navigate to="/contact-us" replace />} />
        <Route path="/About" element={<Navigate to="/about-us" replace />} />
        <Route path="/Contact" element={<Navigate to="/contact-us" replace />} />
        <Route path="/project/jaycon-gateway-tirupati" element={<Navigate to="/projects/jaycon-gateway-tirupati" replace />} />

        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  </BrowserRouter>
);

export default App;
