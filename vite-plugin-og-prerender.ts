import { Plugin } from 'vite';
import fs from 'fs';
import path from 'path';
import { PROJECT_PUBLICATION_GATES } from './src/config/projectGates';
import { renderMarkdownToStaticHtml } from './src/lib/blogMarkdown';

interface OGRoute {
  path: string;
  title: string;
  description: string;
  url: string;
  image: string;
  ogType?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  prerenderHtml?: string;
}

const SITE = 'https://www.naani.in';
const DEFAULT_OG = `${SITE}/naani-projects-logo.png`;

// Static pre-rendered crawlable HTML content for /about-us
const ABOUT_US_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/about-us#breadcrumb",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://www.naani.in/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "About Us",
        "item": "https://www.naani.in/about-us"
      }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": "https://www.naani.in/#founder",
    "name": "Shitish Kumar",
    "jobTitle": "Founder",
    "worksFor": {
      "@id": "https://www.naani.in/#organization"
    },
    "alumniOf": {
      "@type": "EducationalOrganization",
      "name": "Osmania University"
    },
    "knowsAbout": [
      "Hyderabad Real Estate",
      "Property Discovery",
      "Marketing Strategy",
      "RERA Project Evaluation",
      "Residential & Commercial Properties"
    ],
    "image": "https://www.naani.in/shitish-kumar.png",
    "description": "Founder of Naani Projects. Holds an MBA in Marketing from Osmania University with real estate industry experience in Hyderabad dating back to 2017."
  },
  {
    "@context": "https://schema.org",
    "@type": ["Organization", "RealEstateAgent"],
    "@id": "https://www.naani.in/#organization",
    "name": "Naani Projects",
    "alternateName": ["Naani Projects Hyderabad", "Naani Real Estate"],
    "url": "https://www.naani.in",
    "logo": {
      "@type": "ImageObject",
      "@id": "https://www.naani.in/#logo",
      "url": "https://www.naani.in/naani-projects-logo.png",
      "caption": "Naani Projects Logo"
    },
    "founder": {
      "@id": "https://www.naani.in/#founder"
    },
    "telephone": "+919493943946",
    "email": "Naaniprojects@gmail.com",
    "description": "Naani Projects is a Hyderabad-focused real estate property discovery and assistance platform connecting the right buyer with the right seller.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Kondapur",
      "addressLocality": "Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "500084",
      "addressCountry": "IN"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": "https://www.naani.in/about-us#webpage",
    "url": "https://www.naani.in/about-us",
    "name": "About Naani Projects | Hyderabad Real Estate",
    "description": "Meet Naani Projects founder Shitish Kumar. Explore Hyderabad properties, learn about our project-checking approach, and connect with the right buyer or seller.",
    "isPartOf": {
      "@id": "https://www.naani.in/#website"
    },
    "about": [
      { "@id": "https://www.naani.in/#organization" },
      { "@id": "https://www.naani.in/#founder" }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="text-amber-400 font-semibold">About Us</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-[0.2em]">Hyderabad Real Estate Discovery</span>
        <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
          About Naani Projects – <span class="text-amber-400">Hyderabad Real Estate</span>
        </h1>
        <p class="text-xl font-semibold text-amber-300 max-w-3xl mx-auto">
          Connecting the Right Buyer with the Right Property
        </p>
        <p class="text-base sm:text-lg text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          Naani Projects is a Hyderabad-focused real estate property discovery and assistance platform built around one simple goal: connecting the right buyer with the right seller.
        </p>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-4">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Our Story: Built on Real Estate Experience Since 2017</h2>
        <p class="text-slate-300 leading-relaxed">
          Naani Projects is built on real estate experience in Hyderabad dating back to 2017. Founder Shitish Kumar holds an MBA in Marketing from Osmania University and has developed an understanding of the property market through work with real estate teams and companies.
        </p>
        <p class="text-slate-300 leading-relaxed">
          Across team and company sales activity, the experience behind Naani Projects includes more than <strong>500 flats</strong> and <strong>100 villas</strong> sold across Hyderabad. These figures represent the broader team/company track record and should not be interpreted as the founder's individual sales count.
        </p>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-4">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Meet Our Founder – Shitish Kumar</h2>
        <div class="flex flex-col sm:flex-row items-center gap-6">
          <img src="/shitish-kumar.png" alt="Shitish Kumar" title="Shitish Kumar - Founder, Naani Projects" class="w-32 h-32 rounded-full object-cover border-2 border-amber-400 shrink-0" width="128" height="128" />
          <p class="text-slate-300 leading-relaxed">
            Shitish Kumar founded Naani Projects with the aim of making property discovery and buyer-seller connections more straightforward. With an MBA in Marketing from Osmania University and a real estate journey that began in 2017, he brings together marketing knowledge and practical exposure to Hyderabad's property market.
          </p>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">What We Do</h2>
        <div class="grid sm:grid-cols-2 gap-6">
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Property Buying Assistance</h3>
            <p class="text-slate-300 text-sm">We help buyers explore property options based on location, budget, property type, configuration, and intended use.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Property Selling Assistance</h3>
            <p class="text-slate-300 text-sm">Property owners can contact Naani Projects to discuss selling their apartments, villas, plots, or other eligible properties.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Project and Developer Information</h3>
            <p class="text-slate-300 text-sm">We check RERA registration details where applicable and review available project documents, progress, and possession details.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Payment and Home-Loan Guidance</h3>
            <p class="text-slate-300 text-sm">We help customers understand property payment arrangements and general home-loan procedures.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Our Approach to Property and Project Evaluation</h2>
        <ol class="list-decimal pl-6 space-y-2 text-slate-300">
          <li><strong>RERA registration checks:</strong> Check relevant registration details where applicable.</li>
          <li><strong>Developer background:</strong> Review developer history and track record.</li>
          <li><strong>Project information:</strong> Review project documents, approvals, and expected possession details.</li>
          <li><strong>Clear communication:</strong> Distinguish checked info from seller-supplied info.</li>
          <li><strong>Customer due diligence:</strong> Encourage independent legal title and agreement verification.</li>
        </ol>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Our Focus on Hyderabad</h2>
        <div class="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 text-sm font-bold">
          <a href="/projects-in-kokapet" class="text-amber-400 hover:underline">Kokapet</a>
          <a href="/projects-in-tellapur" class="text-amber-400 hover:underline">Tellapur</a>
          <a href="/projects-in-kollur" class="text-amber-400 hover:underline">Kollur</a>
          <a href="/projects-in-narsingi" class="text-amber-400 hover:underline">Narsingi</a>
          <a href="/projects-in-tukkuguda" class="text-amber-400 hover:underline">Tukkuguda</a>
          <a href="/projects-in-bachupally" class="text-amber-400 hover:underline">Bachupally</a>
    <section class="py-16 md:py-24 bg-[#0B101D]">
      <div class="max-w-2xl mx-auto px-4 text-center space-y-6">
        <h2 class="text-2xl font-extrabold text-white">Buying or Selling a Property in Hyderabad?</h2>
        <div class="p-6 rounded-3xl bg-[#0F1629] border border-amber-500/30 space-y-4">
          <h3 class="text-xl font-bold text-white">Contact Naani Projects</h3>
          <div class="flex flex-col sm:flex-row gap-4 justify-center">
            <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%27m%20looking%20to%20buy%2Fsell%20a%20property%20in%20Hyderabad." class="bg-emerald-600 text-white font-bold px-6 py-4 rounded-xl">WhatsApp +91 94939 43946</a>
            <a href="tel:+919493943946" class="bg-amber-500/10 text-amber-400 border border-amber-500/30 font-bold px-6 py-4 rounded-xl">Call +91 94939 43946</a>
          </div>
          <p class="text-xs text-slate-400">Website: https://www.naani.in/</p>
        </div>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. Connecting the Right Buyer with the Right Seller. Call/WhatsApp: +91 94939 43946</p>
  </footer>
</div>`;

// Static pre-rendered crawlable HTML content for /contact-us
const CONTACT_US_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/contact-us#breadcrumb",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://www.naani.in/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Contact Us",
        "item": "https://www.naani.in/contact-us"
      }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": "https://www.naani.in/contact-us#webpage",
    "url": "https://www.naani.in/contact-us",
    "name": "Contact Naani Projects | Hyderabad Real Estate Experts",
    "description": "Contact Naani Projects for apartments, villas, plots and new residential projects in Hyderabad. Get property details, compare projects or request a site visit.",
    "isPartOf": {
      "@id": "https://www.naani.in/#website"
    },
    "about": {
      "@id": "https://www.naani.in/#organization"
    }
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="hover:text-amber-400">About Us</a>
        <a href="/contact-us" class="text-amber-400 font-semibold">Contact</a>
      </nav>
    </div>
  </header>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-[0.2em]">Property Discovery &amp; Assistance</span>
        <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
          Contact Naani Projects – <span class="text-amber-400">Hyderabad Real Estate Experts</span>
        </h1>
        <p class="text-base sm:text-lg md:text-xl text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          Naani Projects is a Hyderabad-focused property discovery platform helping buyers explore apartments, villas, plots and new residential projects across Hyderabad. Contact us to explore properties, request project details, compare projects, check unit availability, request floor plans, or schedule a guided site visit.
        </p>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">How Can We Help You?</h2>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Buy a Property</h3>
            <p class="text-slate-300 text-sm">Looking for an apartment, luxury villa, plot or residential property in Hyderabad based on your budget and preferences.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Explore New Projects</h3>
            <p class="text-slate-300 text-sm">Discover upcoming new residential projects, pre-launch offers, and gated community developments across Hyderabad.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Compare Projects</h3>
            <p class="text-slate-300 text-sm">Compare residential developments based on location advantages, configuration, amenities, and available pricing data.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Get Project Details</h3>
            <p class="text-slate-300 text-sm">Request comprehensive project information including digital brochures, floor plans, specifications, and cost sheets.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0F1629] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Schedule a Site Visit</h3>
            <p class="text-slate-300 text-sm">Request free coordination for guided project site visits at convenient times with dedicated property advisors.</p>
          </div>
          <a href="/list-your-property" class="p-6 rounded-xl bg-[#0F1629] border border-slate-800 block">
            <h3 class="text-lg font-bold text-amber-400">List Your Property</h3>
            <p class="text-slate-300 text-sm">Property owners or developers can explore options to list a residential project or property with Naani Projects.</p>
          </a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Contact Naani Projects</h2>
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800">
            <h3 class="text-base font-bold text-white">Call Us</h3>
            <p class="text-amber-400 font-bold text-sm">+91 94939 43946</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800">
            <h3 class="text-base font-bold text-white">WhatsApp</h3>
            <p class="text-emerald-400 font-bold text-sm">+91 94939 43946</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800">
            <h3 class="text-base font-bold text-white">Email</h3>
            <p class="text-amber-400 font-bold text-sm">Naaniprojects@gmail.com</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800">
            <h3 class="text-base font-bold text-white">Visit Us</h3>
            <p class="text-slate-300 text-sm">Kondapur, Hyderabad, Telangana 500084, India</p>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-4">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Send a Property Enquiry</h2>
        <p class="text-slate-300 leading-relaxed">
          Tell us what type of property you are looking for in Hyderabad and our team can help you explore relevant options, request project information or enquire about a site visit.
        </p>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-4">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Why Contact Naani Projects?</h2>
        <p class="text-slate-300 leading-relaxed">
          Naani Projects provides specialized Hyderabad real estate discovery, multiple housing categories (apartments, villas, plots, gated communities), side-by-side project comparison, easy WhatsApp enquiry flows, and transparent buyer assistance.
        </p>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-4">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">How Our Property Enquiry Process Works</h2>
        <p class="text-slate-300">1. Share Requirements &nbsp;|&nbsp; 2. Explore Suitable Projects &nbsp;|&nbsp; 3. Compare Your Options &nbsp;|&nbsp; 4. Request Project Info &nbsp;|&nbsp; 5. Schedule a Site Visit</p>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Hyderabad Areas We Serve</h2>
        <div class="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 text-sm font-bold">
          <a href="/projects-in-kokapet" class="text-amber-400 hover:underline">Kokapet Projects</a>
          <a href="/projects-in-tellapur" class="text-amber-400 hover:underline">Tellapur Projects</a>
          <a href="/projects-in-gachibowli" class="text-amber-400 hover:underline">Gachibowli Projects</a>
          <a href="/projects-in-narsingi" class="text-amber-400 hover:underline">Narsingi Projects</a>
          <a href="/projects-in-kondapur" class="text-amber-400 hover:underline">Kondapur Projects</a>
          <a href="/projects-in-miyapur" class="text-amber-400 hover:underline">Miyapur Projects</a>
          <a href="/projects-in-bachupally" class="text-amber-400 hover:underline">Bachupally Projects</a>
          <a href="/projects-in-kollur" class="text-amber-400 hover:underline">Kollur Projects</a>
          <a href="/projects-in-tukkuguda" class="text-amber-400 hover:underline">Tukkuguda Projects</a>
          <a href="/projects-in-nallagandla" class="text-amber-400 hover:underline">Nallagandla Projects</a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Property Types You Can Explore</h2>
        <div class="grid sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm font-bold">
          <a href="/hyderabad/2-bhk-flats" class="text-amber-400 hover:underline">2 BHK Flats in Hyderabad</a>
          <a href="/hyderabad/3-bhk-flats" class="text-amber-400 hover:underline">3 BHK Flats in Hyderabad</a>
          <a href="/projects" class="text-amber-400 hover:underline">Apartments in Hyderabad</a>
          <a href="/projects" class="text-amber-400 hover:underline">Villas in Hyderabad</a>
          <a href="/projects" class="text-amber-400 hover:underline">Plots in Hyderabad</a>
          <a href="/projects" class="text-amber-400 hover:underline">New Residential Projects</a>
          <a href="/projects" class="text-amber-400 hover:underline">Gated Community Projects</a>
          <a href="/hyderabad" class="hover:underline">Residential Projects</a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-4">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Hyderabad Real Estate Enquiries</h2>
        <p class="text-slate-300 leading-relaxed">
          Whether you are looking for apartments in Hyderabad, a villa in a gated community, a residential plot or a new project, Naani Projects provides a convenient way to explore property options across Hyderabad. Our team helps you review project details, compare neighborhood locations, and connect with verified builder representatives for site visit arrangements.
        </p>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Frequently Asked Questions</h2>
        <div class="space-y-4">
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800">
            <h3 class="text-lg font-bold text-white">How can I contact Naani Projects?</h3>
            <p class="text-slate-300 text-sm mt-1">Contact Naani Projects via WhatsApp at +91 94939 43946, call us directly at +91 94939 43946, email Naaniprojects@gmail.com, or submit an online enquiry.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800">
            <h3 class="text-lg font-bold text-white">What types of properties can I enquire about?</h3>
            <p class="text-slate-300 text-sm mt-1">Enquire about 2 BHK and 3 BHK apartments, luxury villas, gated community plots, new launches, and under-construction projects in Hyderabad.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800">
            <h3 class="text-lg font-bold text-white">Which areas of Hyderabad does Naani Projects cover?</h3>
            <p class="text-slate-300 text-sm mt-1">We cover Kokapet, Neopolis, Financial District, Gachibowli, Narsingi, Tellapur, Kondapur, HITECH City, Miyapur, Bachupally, Kollur, Tukkuguda, and Shamshabad.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-24 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Explore Hyderabad Properties</h2>
        <p class="text-slate-300">Browse active listings, compare locations, or speak directly with an advisor.</p>
        <div class="flex flex-wrap justify-center gap-6 text-sm font-semibold text-amber-400">
          <a href="/projects" class="hover:underline">Browse Projects</a>
          <a href="/about-us" class="hover:underline">About Naani Projects</a>
          <a href="/list-your-property" class="hover:underline">List Your Property</a>
          <a href="/hyderabad" class="hover:underline">Hyderabad Properties</a>
          <a href="/contact-us" class="hover:underline">Contact Us</a>
        </div>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;

// Static pre-rendered crawlable HTML content for /projects-in-kokapet
const NEO_TOWERS_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/neo-towers-neopolis-kokapet#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Hyderabad", "item": "https://www.naani.in/hyderabad" },
      { "@type": "ListItem", "position": 4, "name": "Kokapet", "item": "https://www.naani.in/projects-in-kokapet" },
      { "@type": "ListItem", "position": 5, "name": "Neo Towers", "item": "https://www.naani.in/projects/neo-towers-neopolis-kokapet" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/neo-towers-neopolis-kokapet#project",
    "name": "Neo Towers",
    "url": "https://www.naani.in/projects/neo-towers-neopolis-kokapet",
    "description": "Neo Towers in Neopolis, Kokapet, Hyderabad. Discover 3 & 4 BHK residences, 57-storey towers, sky amenities, Club Neo, Sky Office, Skydeck and West Hyderabad connectivity.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Plot No. 11, Neopolis, Kokapet, Gandipet",
      "addressLocality": "Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "500075",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Yula Globus Developers LLP"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/neo-towers-neopolis-kokapet#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "What is Neo Towers?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Neo Towers is an uber-premium high-rise residential development located in Plot No. 11, Neopolis, Kokapet, West Hyderabad. Spanning 4.36 acres, it features two iconic 57-storey towers offering luxurious 3 & 4 BHK residences, panoramic 180° views, Sky Office facilities, and Club Neo."
        }
      },
      {
        "@type": "Question",
        "name": "Where is Neo Towers located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Neo Towers is located at Plot No. 11, Neopolis, Kokapet, Gandipet, Telangana – 500075. It commands a prime position in West Hyderabad's high-tech corridor, offering direct access to ORR Exit 1A, Financial District, Gachibowli, and HITEC City."
        }
      },
      {
        "@type": "Question",
        "name": "Who is developing Neo Towers?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Neo Towers is developed by Yula Globus Developers LLP, combining the property development expertise of Yula Properties, Globus, and Meeka."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations are available?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Neo Towers offers large-format 3 BHK and 4 BHK uber-premium apartments."
        }
      },
      {
        "@type": "Question",
        "name": "What are the apartment sizes?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Residences at Neo Towers range from approximately 2,235 sq.ft. for 3 BHK layouts up to 4,565 sq.ft. for expansive 4 BHK suites."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA number?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Neo Towers is registered under Telangana RERA with registration number TG RERA P02400010006."
        }
      },
      {
        "@type": "Question",
        "name": "What amenities are available?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Neo Towers features 40+ lifestyle amenities spread across Club Neo, outdoor sports grounds, convenience lobbies, and rooftop sky decks including tennis courts, swimming pools, pet parks, and crèche."
        }
      },
      {
        "@type": "Question",
        "name": "What is Club Neo?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Club Neo is the dedicated social, wellness, and recreational clubhouse hub at Neo Towers, featuring fitness studios, indoor sports, lounges, clinic, crèche, and community event spaces."
        }
      },
      {
        "@type": "Question",
        "name": "What is Sky Office?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Sky Office is a signature executive workplace amenity at Neo Towers providing private meeting pods, open sky co-working desks, executive boardrooms, plug & play workstations, and office suites for resident professionals."
        }
      },
      {
        "@type": "Question",
        "name": "What is Skydeck?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Skydeck is an elevated rooftop lifestyle deck situated atop the 57-storey twin towers featuring an Open Air Amphitheatre, 3 Telescopic Points, Surya Namaskar Lawn, Star-Map Deck, Sky Trail, Sky Gym, Fragrance Garden, and Sky Cafe."
        }
      },
      {
        "@type": "Question",
        "name": "How is Neo Towers connected to Financial District?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Financial District is located approximately 15–25 minutes from Neo Towers via the Neopolis ORR access network, providing quick daily commutes for corporate professionals."
        }
      },
      {
        "@type": "Question",
        "name": "How is Neo Towers connected to HITEC City?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "HITEC City and Mindspace IT Park are accessible within an estimated 15–25 minute drive band depending on route and traffic conditions."
        }
      },
      {
        "@type": "Question",
        "name": "How can I get current pricing?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Current pricing and availability can vary by configuration, floor, orientation and inventory. Contact Naani Projects at 9493943946 for the latest details."
        }
      },
      {
        "@type": "Question",
        "name": "How can I schedule a site visit?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "You can click 'Schedule a Site Visit' on this page, or directly call or WhatsApp Naani Projects on 9493943946 to arrange a guided property tour."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/projects-in-kokapet" class="hover:text-amber-400">Kokapet</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <nav aria-label="Breadcrumb" class="w-full bg-[#0B101D] border-b border-slate-800/80 py-3 px-4 sm:px-8 lg:px-12 text-xs text-slate-400">
    <div class="max-w-7xl mx-auto flex items-center gap-2">
      <a href="/" class="hover:text-amber-400">Home</a>
      <span>/</span>
      <a href="/projects" class="hover:text-amber-400">Projects</a>
      <span>/</span>
      <a href="/hyderabad" class="hover:text-amber-400">Hyderabad</a>
      <span>/</span>
      <a href="/projects-in-kokapet" class="hover:text-amber-400">Kokapet</a>
      <span>/</span>
      <span class="text-amber-400 font-semibold">Neo Towers</span>
    </div>
  </nav>

  <main>
    <!-- 1. HERO SECTION -->
    <section class="relative py-16 lg:py-24 bg-[#090D16]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-8">
        <div class="inline-block px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs sm:text-sm font-bold tracking-wider uppercase">
          TG RERA P02400010006 • Neopolis, Kokapet
        </div>

        <div class="space-y-4 max-w-4xl mx-auto">
          <h1 class="text-3xl sm:text-5xl md:text-6xl font-extrabold text-white tracking-tight leading-tight">
            Neo Towers Neopolis, Kokapet, Hyderabad – <span class="text-amber-400">3 &amp; 4 BHK Luxury Apartments</span>
          </h1>
          <p class="text-xl sm:text-2xl font-semibold text-slate-200">
            3 &amp; 4 BHK Uber-Premium Apartments in Neopolis, Kokapet
          </p>
          <p class="text-sm sm:text-base text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
            2,235–4,565 sq.ft. Residences • A distinctive high-rise address combining expansive residences, panoramic views, elevated workspaces, sky-level amenities and the connectivity advantage of Neopolis.
          </p>
        </div>

        <div class="relative max-w-5xl mx-auto rounded-3xl overflow-hidden border border-amber-500/30 shadow-2xl my-6">
          <img src="/assets/tower-a.webp" alt="Neo Towers luxury apartments in Neopolis Kokapet Hyderabad" width="1200" height="800" class="w-full h-[480px] object-cover" fetchpriority="high" />
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 max-w-5xl mx-auto pt-4">
          <div class="bg-[#0B101D] border border-amber-500/20 p-3.5 rounded-xl text-center">
            <span class="block text-xl font-black text-amber-400">57 Storeys</span>
            <span class="text-xs text-slate-400">Vertical Skyline Living</span>
          </div>
          <div class="bg-[#0B101D] border border-amber-500/20 p-3.5 rounded-xl text-center">
            <span class="block text-xl font-black text-amber-400">4.36 Acres</span>
            <span class="text-xs text-slate-400">Master-Planned Site</span>
          </div>
          <div class="bg-[#0B101D] border border-amber-500/20 p-3.5 rounded-xl text-center">
            <span class="block text-xl font-black text-amber-400">2 Towers</span>
            <span class="text-xs text-slate-400">Iconic Twin Architecture</span>
          </div>
          <div class="bg-[#0B101D] border border-amber-500/20 p-3.5 rounded-xl text-center">
            <span class="block text-xl font-black text-amber-400">2,235–4,565</span>
            <span class="text-xs text-slate-400">Sq.Ft. Residences</span>
          </div>
          <div class="col-span-2 sm:col-span-1 bg-[#0B101D] border border-amber-500/20 p-3.5 rounded-xl text-center">
            <span class="block text-xl font-black text-amber-400">180° Panoramas</span>
            <span class="text-xs text-slate-400">ORR &amp; Green Views</span>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-4 pt-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20want%20to%20get%20current%20price%20for%20Neo%20Towers%20Neopolis%20Kokapet." target="_blank" rel="noopener noreferrer" class="px-7 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold shadow-xl text-sm sm:text-base">
            Get Current Price
          </a>
          <a href="tel:+919493943946" class="px-7 py-3.5 rounded-xl bg-slate-900 border border-amber-500/30 text-amber-400 font-bold text-sm sm:text-base">
            Call +91 94939 43946
          </a>
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20want%20to%20schedule%20a%20site%20visit%20for%20Neo%20Towers." target="_blank" rel="noopener noreferrer" class="px-6 py-3.5 rounded-xl bg-[#25D366] text-white font-bold text-sm sm:text-base">
            WhatsApp 9493943946
          </a>
        </div>
      </div>
    </section>

    <!-- 2. PROJECT FACT BOX -->
    <section class="py-12 bg-[#0B101D] border-y border-slate-800/80">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <div class="bg-[#090D16] border border-amber-500/30 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <span class="text-xs font-bold text-amber-400 uppercase tracking-widest block">Project Fact Sheet</span>
              <h2 class="text-2xl sm:text-3xl font-extrabold text-white">Neo Towers at a Glance</h2>
            </div>
            <div class="text-xs text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg">
              Project information last verified: August 2026
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Project Name</span>
              <span class="text-white font-bold text-base mt-0.5 block">Neo Towers</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Developer</span>
              <span class="text-white font-bold text-base mt-0.5 block">Yula Globus Developers LLP</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Location</span>
              <span class="text-white font-bold text-base mt-0.5 block">Neopolis, Kokapet, Hyderabad</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Project Type</span>
              <span class="text-white font-bold text-base mt-0.5 block">Uber-Premium Apartments</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Configurations</span>
              <span class="text-amber-400 font-bold text-base mt-0.5 block">3 &amp; 4 BHK</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Residence Size</span>
              <span class="text-white font-bold text-base mt-0.5 block">2,235–4,565 sq.ft.</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Project Area</span>
              <span class="text-white font-bold text-base mt-0.5 block">4.36 Acres</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Towers &amp; Floors</span>
              <span class="text-white font-bold text-base mt-0.5 block">2 Towers • 57 Storeys</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">RERA Number</span>
              <span class="text-amber-400 font-bold text-base mt-0.5 block">TG RERA P02400010006</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800">
              <span class="text-slate-400 block font-medium text-xs">Pricing</span>
              <span class="text-amber-300 font-bold text-base mt-0.5 block">Contact for current details</span>
            </div>
            <div class="bg-[#0B101D] p-4 rounded-xl border border-slate-800 sm:col-span-2">
              <span class="text-slate-400 block font-medium text-xs">Expected Possession</span>
              <span class="text-white font-bold text-base mt-0.5 block">[Confirm with client]</span>
            </div>
          </div>

          <p class="text-xs text-slate-400 italic text-center pt-2">
            Pricing and availability are subject to change. Contact Naani Projects on 9493943946 for current information.
          </p>
        </div>
      </div>
    </section>

    <!-- 3. PROJECT OVERVIEW -->
    <section class="py-16 md:py-24 bg-[#090D16]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div class="lg:col-span-7 space-y-6">
            <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Project Overview</span>
            <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Neo Towers Overview</h2>
            <div class="prose prose-invert text-slate-300 space-y-4 text-base leading-relaxed">
              <p>
                Neo Towers is positioned as an uber-premium residential development in Neopolis, Kokapet, one of West Hyderabad's emerging high-end residential and business districts. The development spans approximately 4.36 acres and comprises two iconic 57-storey towers that define the modern high-rise skyline of West Hyderabad.
              </p>
              <p>
                Residences are offered in large-format 3 and 4 BHK configurations, with sizes ranging from approximately 2,235 to 4,565 sq.ft. The project is engineered around panoramic views, generous layout proportions, acoustic separation, privacy, high-rise architecture, elevated lifestyle, sky-level recreation, work-from-home/business facilities, wellness, and seamless connectivity to the Outer Ring Road (ORR), Financial District, Gachibowli, and HITEC City.
              </p>
              <p>
                The official project website specifically highlights 180° panoramas with views toward the ORR expressway corridor, the Hyderabad city skyline, and the protected green landscape of the 111 GO Green Reserve. View experience varies by tower, floor, orientation, and apartment position across the two towers.
              </p>
              <p>
                As Neopolis develops into a premier master-planned commercial and high-density residential zone, Neo Towers provides homebuyers and executives with an elevated lifestyle experience backed by Club Neo, Sky Office, and rooftop Skydeck amenities.
              </p>
            </div>
          </div>
          <div class="lg:col-span-5">
            <div class="rounded-3xl overflow-hidden border border-amber-500/30 shadow-2xl">
              <img src="/assets/tower-b.jpg" alt="Neo Towers twin tower residential development in Neopolis Kokapet" width="1000" height="650" class="w-full h-[450px] object-cover" loading="lazy" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. PROJECT HIGHLIGHTS -->
    <section class="py-16 md:py-24 bg-[#0B101D] border-t border-slate-800/80">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div class="lg:col-span-6 space-y-4">
            <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Architectural Highlights</span>
            <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Project Highlights</h2>
            <p class="text-slate-300 text-base leading-relaxed">
              Neo Towers introduces a vertical profile across two iconic 57-storey towers, delivering high-rise lifestyle positioning and an elevated skyline presence in Neopolis, Kokapet.
            </p>
            <div class="space-y-3 text-sm text-slate-300 pt-2">
              <div class="flex items-start gap-2 font-medium"><span class="text-amber-400">✔</span> <span><strong>57-Storey Twin-Tower Skyline:</strong> Landmark vertical architecture commanding views across West Hyderabad.</span></div>
              <div class="flex items-start gap-2 font-medium"><span class="text-amber-400">✔</span> <span><strong>180° Panoramic Views:</strong> Wider visual horizons toward ORR expressway, city skyline, and green reserves.</span></div>
              <div class="flex items-start gap-2 font-medium"><span class="text-amber-400">✔</span> <span><strong>111 GO Green Reserve Views:</strong> Unobstructed green perspectives protecting visual relief.</span></div>
              <div class="flex items-start gap-2 font-medium"><span class="text-amber-400">✔</span> <span><strong>Corner-Plot Positioning:</strong> Located at Plot No. 11, Neopolis for natural light and ventilation.</span></div>
            </div>
          </div>
          <div class="lg:col-span-6 bg-[#090D16] p-4 rounded-3xl border border-amber-500/20">
            <img src="/assets/color-building.png" alt="Neo Towers twin tower architecture in Neopolis Kokapet Hyderabad" width="800" height="600" class="w-full h-[320px] object-contain mx-auto" loading="lazy" />
          </div>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div class="bg-[#090D16] p-6 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <span class="block text-2xl font-black text-white">4.36 Acres</span>
            <span class="text-xs text-slate-400 font-medium block">Project Land Area</span>
          </div>
          <div class="bg-[#090D16] p-6 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <span class="block text-2xl font-black text-white">2 Towers</span>
            <span class="text-xs text-slate-400 font-medium block">Iconic Twin Architecture</span>
          </div>
          <div class="bg-[#090D16] p-6 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <span class="block text-2xl font-black text-white">57 Storeys</span>
            <span class="text-xs text-slate-400 font-medium block">Vertical High-Rise Living</span>
          </div>
          <div class="bg-[#090D16] p-6 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <span class="block text-2xl font-black text-white">3 &amp; 4 BHK</span>
            <span class="text-xs text-slate-400 font-medium block">2,235–4,565 sq.ft.</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. CLUB NEO SECTION -->
    <section class="py-16 md:py-24 bg-[#090D16]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div class="lg:col-span-6 order-2 lg:order-1">
            <div class="rounded-3xl overflow-hidden border border-amber-500/30 shadow-2xl">
              <img src="/assets/club-neo.png" alt="Club Neo amenities at Neo Towers Neopolis Kokapet" width="1000" height="650" class="w-full h-[480px] object-cover" loading="lazy" />
            </div>
          </div>
          <div class="lg:col-span-6 order-1 lg:order-2 space-y-6">
            <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Recreation &amp; Wellness</span>
            <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Club Neo at Neo Towers</h2>
            <p class="text-slate-300 text-base leading-relaxed">
              The official website positions Club Neo as a major lifestyle component and the social and recreational hub of the project, incorporating fitness, indoor sports, family facilities, and community lounges.
            </p>
            <p class="text-slate-300 text-base leading-relaxed">
              Club Neo provides a multi-level social ecosystem featuring fully equipped fitness studios, indoor badminton and squash courts, community event spaces, senior citizen lounges, an health clinic with physio suite, pharmacy, grocery store, and children's crèche.
            </p>
            <div class="pt-2">
              <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20want%20details%20about%20Club%20Neo%20at%20Neo%20Towers." target="_blank" rel="noopener noreferrer" class="inline-block px-6 py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm shadow-md">
                Explore Club Neo Details
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. SKYDECK & ELEVATED LIFESTYLE -->
    <section class="py-16 md:py-24 bg-[#0B101D] border-y border-slate-800/80">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div class="lg:col-span-6 space-y-6">
            <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Elevated Lifestyle</span>
            <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Skydeck &amp; Elevated Lifestyle</h2>
            <p class="text-slate-300 text-base leading-relaxed">
              The official website highlights Skydeck as a signature rooftop experience atop the 57-storey twin towers featuring an Open Air Amphitheatre, 3 Telescopic Points, Surya Namaskar Lawn, Star-Map Deck, Sky Trail, Sky Gym, Fragrance Garden, and Sky Cafe.
            </p>
            <p class="text-slate-300 text-base leading-relaxed">
              Residents can experience sunrise yoga on the Surya Namaskar Lawn, morning runs on the Sky Trail walking track, workout sessions at the elevated Sky Gym, evening relaxation at Sky Cafe, and nighttime stargazing through high-powered astronomical telescopes.
            </p>
            <div class="pt-2">
              <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20please%20share%20Skydeck%20details%20for%20Neo%20Towers." target="_blank" rel="noopener noreferrer" class="inline-block px-6 py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm shadow-md">
                Get Amenity Details
              </a>
            </div>
          </div>
          <div class="lg:col-span-6">
            <div class="rounded-3xl overflow-hidden border border-amber-500/30 shadow-2xl">
              <img src="/assets/skydeck.jpg" alt="Neo Towers Skydeck rooftop amenities in Neopolis Kokapet" width="1000" height="650" class="w-full h-[480px] object-cover" loading="lazy" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 7. SKY OFFICE WORKSPACES -->
    <section class="py-16 md:py-20 bg-[#090D16]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <div class="text-center max-w-3xl mx-auto space-y-4">
          <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Work Above The Ordinary</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Sky Office – Executive Workspaces</h2>
          <p class="text-slate-300 text-base">
            Integrated executive work facilities designed for resident professionals, remote executives, and business owners within Neo Towers.
          </p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <h3 class="text-base font-bold text-white">Private Meeting Pods</h3>
            <p class="text-xs text-slate-400">Acoustic pods for private client discussions and video calls.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <h3 class="text-base font-bold text-white">Open Sky Co-Working</h3>
            <p class="text-xs text-slate-400">Open deck workstations with panoramic city skyline views.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <h3 class="text-base font-bold text-white">Boardrooms</h3>
            <p class="text-xs text-slate-400">Fully wired presentation rooms for formal team meetings.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 text-center space-y-2">
            <h3 class="text-base font-bold text-white">Plug &amp; Play Desks</h3>
            <p class="text-xs text-slate-400">High-speed connectivity desks for independent work.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 text-center space-y-2 md:col-span-2 lg:col-span-1">
            <h3 class="text-base font-bold text-white">Executive Suites</h3>
            <p class="text-xs text-slate-400">Dedicated suites for business networking and collaboration.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 8. MASTER AMENITIES MATRIX -->
    <section class="py-16 md:py-24 bg-[#0B101D] border-y border-slate-800/80">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <div class="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Master Amenity List</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Neo Towers Amenities</h2>
          <p class="text-slate-300 text-base">
            Verified amenities divided into lifestyle, wellness, recreation, community, outdoor, and sky-level experiences.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div class="bg-[#090D16] p-6 rounded-3xl border border-amber-500/20 space-y-3">
            <h3 class="text-lg font-bold text-white border-b border-slate-800 pb-2">Outdoor &amp; Sports</h3>
            <ul className="space-y-1.5 text-xs text-slate-300 font-medium">
              <li>• Tennis Court</li>
              <li>• Pickleball Court</li>
              <li>• Half Basketball Court</li>
              <li>• Box Cricket</li>
              <li>• Multipurpose Lawn</li>
              <li>• Dedicated Pet Park</li>
              <li>• Fitness Strip</li>
            </ul>
          </div>
          <div class="bg-[#090D16] p-6 rounded-3xl border border-amber-500/20 space-y-3">
            <h3 class="text-lg font-bold text-white border-b border-slate-800 pb-2">Community &amp; Lobbies</h3>
            <ul className="space-y-1.5 text-xs text-slate-300 font-medium">
              <li>• Reception Lobbies</li>
              <li>• Clinic &amp; Physio Suite</li>
              <li>• Pharmacy &amp; Grocery Store</li>
              <li>• ATM Kiosk</li>
              <li>• Senior Citizen Lounge</li>
              <li>• Children's Crèche</li>
              <li>• Art Gallery</li>
            </ul>
          </div>
          <div class="bg-[#090D16] p-6 rounded-3xl border border-amber-500/20 space-y-3">
            <h3 class="text-lg font-bold text-white border-b border-slate-800 pb-2">Sky Office Workspaces</h3>
            <ul className="space-y-1.5 text-xs text-slate-300 font-medium">
              <li>• Private Meeting Pods</li>
              <li>• Open Sky Co-Working</li>
              <li>• Wired Boardrooms</li>
              <li>• Plug &amp; Play Workstations</li>
              <li>• Executive Office Suites</li>
            </ul>
          </div>
          <div class="bg-[#090D16] p-6 rounded-3xl border border-amber-500/20 space-y-3">
            <h3 class="text-lg font-bold text-white border-b border-slate-800 pb-2">Sky-Level Experiences</h3>
            <ul className="space-y-1.5 text-xs text-slate-300 font-medium">
              <li>• Open Air Amphitheatre</li>
              <li>• Telescope Points ×3</li>
              <li>• Surya Namaskar Lawn</li>
              <li>• Star-Map Deck</li>
              <li>• Sky Trail &amp; Sky Gym</li>
              <li>• Fragrance Garden</li>
              <li>• Sky Cafe</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- 9. DEDICATED FLOOR PLANS SECTION -->
    <section class="py-16 md:py-24 bg-[#090D16]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
        <div class="text-center max-w-3xl mx-auto space-y-4">
          <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Architectural Drawings</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Neo Towers Floor Plans</h2>
          <p class="text-slate-300 text-base">
            Explore high-resolution layout drawings for 3 &amp; 4 BHK residences at Neo Towers.
          </p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div class="bg-[#0B101D] p-6 rounded-3xl border border-amber-500/20 space-y-4">
            <h3 class="text-lg font-bold text-white">Neo Towers 3 BHK Apartment Floor Plan</h3>
            <p class="text-xs text-slate-400">Ranging from approximately 2,235 sq.ft. featuring spacious living rooms, wide balconies, and utility areas.</p>
            <img src="/assets/floor-plan-1.jpg" alt="Neo Towers 3 BHK apartment floor plan" width="800" height="600" class="w-full h-[360px] object-contain mx-auto bg-white p-2 rounded-2xl" loading="lazy" />
            <div class="pt-2 text-right">
              <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20please%20send%203%20BHK%20floor%20plan%20for%20Neo%20Towers." target="_blank" rel="noopener noreferrer" class="inline-block px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">
                Request Detailed Floor Plan
              </a>
            </div>
          </div>
          <div class="bg-[#0B101D] p-6 rounded-3xl border border-amber-500/20 space-y-4">
            <h3 class="text-lg font-bold text-white">Neo Towers 4 BHK Apartment Floor Plan</h3>
            <p class="text-xs text-slate-400">Up to approximately 4,565 sq.ft. featuring grand entry foyer, family lounge, servant room, and panoramic view deck.</p>
            <img src="/assets/floor-plan-2.jpg" alt="Neo Towers 4 BHK apartment floor plan" width="800" height="600" class="w-full h-[360px] object-contain mx-auto bg-white p-2 rounded-2xl" loading="lazy" />
            <div class="pt-2 text-right">
              <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20please%20send%204%20BHK%20floor%20plan%20for%20Neo%20Towers." target="_blank" rel="noopener noreferrer" class="inline-block px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">
                Request Detailed Floor Plan
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 10. PROJECT GALLERY -->
    <section class="py-16 md:py-24 bg-[#0B101D] border-t border-slate-800/80">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <div class="text-center max-w-3xl mx-auto space-y-4">
          <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Project Showcase</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Neo Towers Project Gallery</h2>
          <p class="text-slate-300 text-base">
            Complete collection of verified Neo Towers project elevation, clubhouse, skydeck, and floor plan images.
          </p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div class="bg-[#090D16] p-3 rounded-2xl border border-slate-800">
            <img src="/assets/tower-a.webp" alt="Neo Towers luxury apartments in Neopolis Kokapet Hyderabad" width="600" height="400" class="w-full h-56 object-cover rounded-xl" loading="lazy" />
            <p class="text-xs font-bold text-white mt-2">Tower A Exterior Elevation</p>
          </div>
          <div class="bg-[#090D16] p-3 rounded-2xl border border-slate-800">
            <img src="/assets/tower-b.jpg" alt="Neo Towers twin tower residential development in Neopolis Kokapet" width="600" height="400" class="w-full h-56 object-cover rounded-xl" loading="lazy" />
            <p class="text-xs font-bold text-white mt-2">Tower B Skyline View</p>
          </div>
          <div class="bg-[#090D16] p-3 rounded-2xl border border-slate-800">
            <img src="/assets/color-building.png" alt="Neo Towers twin tower architecture in Neopolis Kokapet Hyderabad" width="600" height="400" class="w-full h-56 object-contain rounded-xl" loading="lazy" />
            <p class="text-xs font-bold text-white mt-2">Twin Tower Architectural Profile</p>
          </div>
          <div class="bg-[#090D16] p-3 rounded-2xl border border-slate-800">
            <img src="/assets/club-neo.png" alt="Club Neo amenities at Neo Towers Neopolis Kokapet" width="600" height="400" class="w-full h-56 object-cover rounded-xl" loading="lazy" />
            <p class="text-xs font-bold text-white mt-2">Club Neo Clubhouse Hub</p>
          </div>
          <div class="bg-[#090D16] p-3 rounded-2xl border border-slate-800">
            <img src="/assets/skydeck.jpg" alt="Neo Towers Skydeck rooftop amenities in Neopolis Kokapet" width="600" height="400" class="w-full h-56 object-cover rounded-xl" loading="lazy" />
            <p class="text-xs font-bold text-white mt-2">Skydeck Rooftop Experience</p>
          </div>
          <div class="bg-[#090D16] p-3 rounded-2xl border border-slate-800">
            <img src="/assets/floor-plan-1.jpg" alt="Neo Towers 3 BHK apartment floor plan" width="600" height="400" class="w-full h-56 object-contain rounded-xl bg-white p-1" loading="lazy" />
            <p class="text-xs font-bold text-white mt-2">3 BHK Unit Floor Plan</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 11. LOCATION & CONNECTIVITY -->
    <section class="py-16 md:py-24 bg-[#090D16]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
        <div class="text-center max-w-3xl mx-auto space-y-4">
          <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Prime West Hyderabad</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Neo Towers Location &amp; Connectivity</h2>
          <p class="text-slate-300 text-base">
            Positioned in Neopolis, Kokapet, offering high-rise connectivity advantage across West Hyderabad.
          </p>
        </div>

        <div class="prose prose-invert max-w-none text-slate-300 space-y-6 text-base leading-relaxed font-normal">
          <p>
            Neopolis, Kokapet has emerged as West Hyderabad's master-planned high-rise skyline district. Characterized by wide arterial grid roads, underground utility networks, commercial high-rises, and prime residential developments, Neopolis offers direct access to the Outer Ring Road (ORR) expressway network.
          </p>
          <p>
            Positioned near ORR Exit 1A, Neo Towers provides seamless transit toward Financial District, Gachibowli, HITEC City, and Mindspace IT Park. Contact Naani Projects for the latest location and connectivity details.
          </p>
        </div>

        <div class="overflow-x-auto bg-[#0B101D] rounded-2xl border border-amber-500/20 p-4">
          <h3 class="text-lg font-bold text-white mb-4 px-2">Location Connectivity Table</h3>
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="border-b border-slate-800 text-amber-400 font-bold uppercase text-xs">
                <th class="py-3 px-4">Destination</th>
                <th class="py-3 px-4 text-right">Approximate Project-Published Range</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 text-slate-300 text-xs sm:text-sm">
              <tr><td class="py-3 px-4 font-semibold text-white">ORR Exit 1A</td><td class="py-3 px-4 text-right text-amber-300 font-bold">Immediate expressway route</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">Financial District</td><td class="py-3 px-4 text-right text-amber-300 font-bold">15–25 min</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">HITEC City IT Park</td><td class="py-3 px-4 text-right text-amber-300 font-bold">15–25 min</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">Mindspace IT Park</td><td class="py-3 px-4 text-right text-amber-300 font-bold">15–25 min</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">Rajiv Gandhi International Airport</td><td class="py-3 px-4 text-right text-amber-300 font-bold">1–30 min category</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">Oakridge International School</td><td class="py-3 px-4 text-right text-amber-300 font-bold">10–22 min category</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">DPS Khajaguda</td><td class="py-3 px-4 text-right text-amber-300 font-bold">10–22 min category</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">AIG Hospitals</td><td class="py-3 px-4 text-right text-amber-300 font-bold">15–25 min category</td></tr>
              <tr><td class="py-3 px-4 font-semibold text-white">Inorbit Mall / IKEA Hyderabad</td><td class="py-3 px-4 text-right text-amber-300 font-bold">20–25 min category</td></tr>
            </tbody>
          </table>
          <p class="text-[11px] text-slate-400 mt-3 italic text-center">
            Travel times are approximate, based on project-published location information, and may vary depending on traffic, route and time of day. Contact Naani Projects for the latest location and connectivity details.
          </p>
        </div>
      </div>
    </section>

    <!-- 12. DEVELOPER & RERA -->
    <section class="py-16 md:py-24 bg-[#0B101D] border-t border-slate-800/80">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div class="space-y-4 bg-[#090D16] p-8 rounded-3xl border border-amber-500/20">
            <h2 class="text-2xl font-bold text-white">About the Project Developers</h2>
            <p class="text-slate-300 text-sm leading-relaxed">
              The official website displays Yula Properties, Globus, and Meeka as project-related brands/partners and identifies Yula Globus Developers LLP in the project information.
            </p>
            <p class="text-xs text-slate-400">Site Address: Plot No. 11, Neopolis, Kokapet, Gandipet, Telangana – 500075.</p>
          </div>
          <div class="space-y-4 bg-[#090D16] p-8 rounded-3xl border border-amber-500/20">
            <h2 class="text-2xl font-bold text-white">RERA Registration</h2>
            <p class="text-xl font-bold text-amber-400">TG RERA P02400010006</p>
            <p class="text-xs text-slate-300">Buyers should independently verify registration, approved plans, and status on the official Telangana RERA portal.</p>
            <a href="https://rera.telangana.gov.in/" target="_blank" rel="noopener noreferrer" class="inline-block text-xs text-amber-400 font-bold hover:underline">Verify on Telangana RERA Portal →</a>
          </div>
        </div>
      </div>
    </section>

    <!-- 13. HOMEBUYER PERSPECTIVE -->
    <section class="py-16 md:py-20 bg-[#090D16]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <div class="text-center max-w-3xl mx-auto space-y-2">
          <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Buyer Analysis</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Who Could Consider Neo Towers?</h2>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div class="bg-[#0B101D] p-6 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="text-lg font-bold text-white">For Families</h3>
            <p class="text-xs text-slate-300 leading-relaxed">Large 3 &amp; 4 BHK formats, Club Neo recreation, clinic, and crèche facilities appeal to growing families.</p>
          </div>
          <div class="bg-[#0B101D] p-6 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="text-lg font-bold text-white">For Professionals</h3>
            <p class="text-xs text-slate-300 leading-relaxed">Sky Office meeting pods, co-working decks, and quick Financial District commutes benefit executives.</p>
          </div>
          <div class="bg-[#0B101D] p-6 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="text-lg font-bold text-white">For Lifestyle Buyers</h3>
            <p class="text-xs text-slate-300 leading-relaxed">Rooftop Skydeck, 57-storey high-rise skyline views, and sky trails offer a signature elevated experience.</p>
          </div>
          <div class="bg-[#0B101D] p-6 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="text-lg font-bold text-white">For Large-Home Buyers</h3>
            <p class="text-xs text-slate-300 leading-relaxed">Generous residence sizing from 2,235 to 4,565 sq.ft. provides ample living separation.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 14. INTERNAL LINKS -->
    <section class="py-16 md:py-20 bg-[#0B101D] border-t border-slate-800/80">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl font-bold text-white">Compare Neo Towers With Premium Projects in West Hyderabad</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm font-semibold text-amber-400">
          <a href="/projects-in-neopolis" class="hover:underline">Explore Projects in Neopolis</a>
          <a href="/projects-in-kokapet" class="hover:underline">Compare Apartments in Kokapet</a>
          <a href="/projects-in-financial-district" class="hover:underline">Flats Near Financial District</a>
          <a href="/projects/the-cascades-neopolis" class="hover:underline">The Cascades Neopolis</a>
          <a href="/projects/rise-with-9-neopolis-kokapet" class="hover:underline">Rise With 9 Neopolis</a>
          <a href="/projects/linq-by-raghava-neopolis" class="hover:underline">LINQ by Raghava</a>
        </div>
      </div>
    </section>

    <!-- 15. FAQS SECTION -->
    <section class="py-16 md:py-24 bg-[#090D16]">
      <div class="max-w-4xl mx-auto px-4 sm:px-8 space-y-8">
        <div class="text-center space-y-4">
          <span class="px-3 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-widest">Informational Guide</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Frequently Asked Questions</h2>
          <p class="text-slate-300 text-base">Clear answers to essential questions about Neo Towers in Neopolis, Kokapet.</p>
        </div>

        <div class="space-y-4 text-sm">
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What is Neo Towers?</h3>
            <p class="text-slate-300 leading-relaxed">Neo Towers is an uber-premium high-rise residential development located in Plot No. 11, Neopolis, Kokapet, West Hyderabad. Spanning 4.36 acres, it features two iconic 57-storey towers offering luxurious 3 &amp; 4 BHK residences, panoramic 180° views, Sky Office facilities, and Club Neo.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">Where is Neo Towers located?</h3>
            <p class="text-slate-300 leading-relaxed">Neo Towers is located at Plot No. 11, Neopolis, Kokapet, Gandipet, Telangana – 500075. It commands a prime position in West Hyderabad's high-tech corridor, offering direct access to ORR Exit 1A, Financial District, Gachibowli, and HITEC City.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">Who is developing Neo Towers?</h3>
            <p class="text-slate-300 leading-relaxed">Neo Towers is developed by Yula Globus Developers LLP, combining the property development expertise of Yula Properties, Globus, and Meeka.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What configurations are available?</h3>
            <p class="text-slate-300 leading-relaxed">Neo Towers offers large-format 3 BHK and 4 BHK uber-premium apartments.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What are the apartment sizes?</h3>
            <p class="text-slate-300 leading-relaxed">Residences at Neo Towers range from approximately 2,235 sq.ft. for 3 BHK layouts up to 4,565 sq.ft. for expansive 4 BHK suites.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What is the RERA number?</h3>
            <p class="text-slate-300 leading-relaxed">Neo Towers is registered under Telangana RERA with registration number TG RERA P02400010006.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What amenities are available?</h3>
            <p class="text-slate-300 leading-relaxed">Neo Towers features 40+ lifestyle amenities spread across Club Neo, outdoor sports grounds, convenience lobbies, and rooftop sky decks including tennis courts, swimming pools, pet parks, and crèche.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What is Club Neo?</h3>
            <p class="text-slate-300 leading-relaxed">Club Neo is the dedicated social, wellness, and recreational clubhouse hub at Neo Towers, featuring fitness studios, indoor sports, lounges, clinic, crèche, and community event spaces.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What is Sky Office?</h3>
            <p class="text-slate-300 leading-relaxed">Sky Office is a signature executive workplace amenity at Neo Towers providing private meeting pods, open sky co-working desks, executive boardrooms, plug &amp; play workstations, and office suites for resident professionals.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">What is Skydeck?</h3>
            <p class="text-slate-300 leading-relaxed">Skydeck is an elevated rooftop lifestyle deck situated atop the 57-storey twin towers featuring an Open Air Amphitheatre, 3 Telescopic Points, Surya Namaskar Lawn, Star-Map Deck, Sky Trail, Sky Gym, Fragrance Garden, and Sky Cafe.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">How is Neo Towers connected to Financial District?</h3>
            <p class="text-slate-300 leading-relaxed">Financial District is located approximately 15–25 minutes from Neo Towers via the Neopolis ORR access network, providing quick daily commutes for corporate professionals.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">How is Neo Towers connected to HITEC City?</h3>
            <p class="text-slate-300 leading-relaxed">HITEC City and Mindspace IT Park are accessible within an estimated 15–25 minute drive band depending on route and traffic conditions.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">How can I get current pricing?</h3>
            <p class="text-slate-300 leading-relaxed">Current pricing and availability can vary by configuration, floor, orientation and inventory. Contact Naani Projects at 9493943946 for the latest details.</p>
          </div>
          <div class="bg-[#0B101D] p-5 rounded-2xl border border-amber-500/20 space-y-2">
            <h3 class="font-bold text-white text-base">How can I schedule a site visit?</h3>
            <p class="text-slate-300 leading-relaxed">You can click 'Schedule a Site Visit' on this page, or directly call or WhatsApp Naani Projects on 9493943946 to arrange a guided property tour.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 16. SOURCE METHODOLOGY & DISCLAIMER -->
    <section class="py-8 bg-[#070A11] border-t border-slate-800 text-slate-400 text-xs">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 space-y-2">
        <p>
          <strong>Information Source:</strong> Project information has been compiled primarily from the official Neo Towers project website and publicly available regulatory information. Project specifications, availability, plans and other details may change. Buyers should independently verify current information with the promoter and Telangana RERA before making a purchase decision.
        </p>
        <p>
          <strong>RERA Disclaimer:</strong> Neo Towers is presented with Telangana RERA registration number TG RERA P02400010006. Contact sales support on 9493943946 for verified documentation.
        </p>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;

// Static pre-rendered crawlable HTML content for /projects/trump-towers-hyderabad-kokapet
const TRUMP_TOWERS_PRERENDER_HTML = `<div class="min-h-screen bg-[#070A11] text-slate-100 font-sans">
  <main class="pt-20">
    <section class="relative py-16 bg-[#0B101D] border-b border-slate-800">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
        <span class="px-3.5 py-1 rounded-md bg-amber-500/10 text-amber-400 text-xs font-bold uppercase tracking-wider">Ultra-Luxury Branded Residences</span>
        <h1 class="text-4xl sm:text-6xl font-extrabold text-white">Trump Towers Hyderabad, Kokapet – Ultra-Luxury Branded Residences</h1>
        <p class="text-xl font-semibold text-slate-200">Ultra-Luxury Branded Residences in Kokapet's Golden Mile</p>
        <p class="text-slate-300 text-base max-w-3xl leading-relaxed">
          A landmark twin-tower residential development rising up to 65 storeys, combining expansive residences, private elevators, private decks and a three-level floating Trump Club in one of West Hyderabad's premium residential corridors.
        </p>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl pt-4">
          <div class="bg-[#070A11] p-3.5 rounded-xl border border-slate-800 text-center"><span class="block text-lg font-bold text-amber-400">Up to 65 Storeys</span><span class="text-xs text-slate-400">Vertical Skyline Icon</span></div>
          <div class="bg-[#070A11] p-3.5 rounded-xl border border-slate-800 text-center"><span class="block text-lg font-bold text-amber-400">Approx. 4.04 Acres</span><span class="text-xs text-slate-400">Master-Planned Site</span></div>
          <div class="bg-[#070A11] p-3.5 rounded-xl border border-slate-800 text-center"><span class="block text-lg font-bold text-amber-400">2 Towers</span><span class="text-xs text-slate-400">Twin Architecture</span></div>
          <div class="bg-[#070A11] p-3.5 rounded-xl border border-slate-800 text-center"><span class="block text-lg font-bold text-emerald-400">P02400010871</span><span class="text-xs text-slate-400">Telangana RERA</span></div>
        </div>
      </div>
    </section>

    <section class="py-16 bg-[#070A11]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
        <h2 class="text-3xl font-extrabold text-white">Trump Towers Hyderabad at a Glance</h2>
        <table class="w-full text-left text-sm text-slate-300 border border-slate-800">
          <tbody class="divide-y divide-slate-800">
            <tr><td class="py-3 px-4 font-bold text-white">Project</td><td class="py-3 px-4">Trump Towers Hyderabad</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">Location</td><td class="py-3 px-4">Golden Mile, Kokapet, Hyderabad, Telangana – 500075</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">Promoter</td><td class="py-3 px-4">Ira The Edge Developers LLP</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">Development Partner</td><td class="py-3 px-4">Tribeca Developers</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">RERA No.</td><td class="py-3 px-4 font-mono font-bold text-emerald-400">P02400010871</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">RERA Completion Date</td><td class="py-3 px-4 font-bold text-amber-300">15 May 2031</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">Site Area</td><td class="py-3 px-4">16,389.76 sq.m. (Approx. 4.04 Acres)</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">Configurations</td><td class="py-3 px-4">3.5, 4, 4.5 &amp; 6 BHK Formats (3,600–12,000 sq.ft.)</td></tr>
            <tr><td class="py-3 px-4 font-bold text-white">Residential Units</td><td class="py-3 px-4 font-bold text-amber-400">[Verify against current RERA certificate]</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="py-16 bg-[#0B101D]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 space-y-6 text-slate-300 text-base leading-relaxed">
        <h2 class="text-3xl font-extrabold text-white">Comprehensive Project Overview</h2>
        <p>Trump Towers Hyderabad brings a global branded-residential concept to Kokapet's Golden Mile, placing a highly amenity-rich luxury development within West Hyderabad's premium residential corridor.</p>
        <p>Spanning approximately 4.04 acres, Trump Towers Hyderabad features two iconic 65-storey residential towers designed to command an unmistakable presence on West Hyderabad's skyline. Developed by Ira The Edge Developers LLP in partnership with Tribeca Developers, the project introduces a high-elevation architectural form paired with large-format 3.5, 4, 4.5, and 6 BHK residences ranging from approximately 3,600 sq.ft. to 12,000 sq.ft.</p>
        <p>Every residence is conceived around maximum privacy and grand living proportions. Highlights include dedicated private elevator entry directly into individual apartments, expansive floor-to-ceiling double-glazed window walls, private outdoor decks with panoramic vistas over the Golden Mile, and meticulously engineered room layouts designed for high-end bespoke interior customization.</p>
      </div>
    </section>

    <section class="py-16 bg-[#070A11] border-t border-slate-800 text-xs text-slate-400">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 space-y-2">
        <p><strong>Official Brand Licensing Disclaimer:</strong> Trump Towers Hyderabad is not owned, developed or sold by Donald J. Trump, The Trump Organization or any of their affiliates. Ira The Edge Developers LLP is the developer and promoter of the property and uses the “Trump” name and mark under licence from DT Marks Hyderabad LLC, subject to the applicable agreement.</p>
        <p><strong>RERA Notice:</strong> TG RERA Reg. No. P02400010871. RERA completion date: 15 May 2031. Contact sales support on 9493943946 for verified documentation.</p>
      </div>
    </section>
  </main>
</div>`;

const KOKAPET_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects-in-kokapet#breadcrumb",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://www.naani.in/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Projects",
        "item": "https://www.naani.in/projects"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "Kokapet",
        "item": "https://www.naani.in/projects-in-kokapet"
      }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": "https://www.naani.in/projects-in-kokapet#webpage",
    "url": "https://www.naani.in/projects-in-kokapet",
    "name": "Projects in Kokapet, Hyderabad | Apartments & Homes | Naani Projects",
    "description": "Compare residential projects, apartments, and gated layouts in Kokapet, Hyderabad. View floor plans, location advantages, and project details.",
    "isPartOf": {
      "@id": "https://www.naani.in/#website"
    },
    "about": {
      "@id": "https://www.naani.in/#organization"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": "https://www.naani.in/projects-in-kokapet#itemlist",
    "name": "Projects in Kokapet, Hyderabad",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "url": "https://www.naani.in/projects/brigade-gateway-neopolis-kokapet-hyderabad",
        "name": "Brigade Gateway Neopolis"
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="hover:text-amber-400">About Us</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <nav aria-label="Breadcrumb" class="w-full bg-[#0B101D] border-b border-slate-800/80 py-3 px-4 sm:px-8 lg:px-12 text-xs text-slate-400">
    <div class="max-w-6xl mx-auto flex items-center gap-2">
      <a href="/" class="hover:text-amber-400">Home</a>
      <span>/</span>
      <a href="/projects" class="hover:text-amber-400">Projects</a>
      <span>/</span>
      <span class="text-amber-400 font-medium">Kokapet</span>
    </div>
  </nav>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-[0.2em]">Hyderabad Properties</span>
        <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
          Projects in Kokapet – <span class="text-amber-400">Luxury Apartments &amp; Homes</span>
        </h1>
        <p class="text-base sm:text-lg md:text-xl text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          Kokapet is a major residential hub in West Hyderabad, located close to the Financial District and Neopolis SEZ, featuring multi-tower apartment developments and gated communities.
        </p>
        <div class="flex flex-wrap justify-center gap-4 pt-4">
          <a href="https://wa.me/919493943946?text=Hi%2C%20share%20top%20projects%20in%20Kokapet%2C%20Hyderabad." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg">
            WhatsApp for Kokapet Projects
          </a>
          <a href="tel:+919493943946" class="px-6 py-3 rounded-xl bg-slate-900 border border-amber-500/40 text-amber-400 font-bold text-sm">
            Call +91 94939 43946
          </a>
          <a href="https://wa.me/919493943946?text=Hi%2C%20I%20want%20to%20book%20a%20site%20visit%20in%20Kokapet." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold text-sm">
            Book Site Visit
          </a>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto pt-6 text-center">
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Active Projects</p>
            <p class="font-bold text-amber-400 text-lg">1+</p>
          </div>
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Configurations</p>
            <p class="font-bold text-white text-lg">2/3/4/5/6 BHK</p>
          </div>
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Location</p>
            <p class="font-bold text-white text-lg">Kokapet, HYD</p>
          </div>
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Possession</p>
            <p class="font-bold text-white text-lg">2025–2028</p>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Featured Projects in Kokapet</h2>
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div class="p-6 rounded-2xl bg-[#0F1629] border border-slate-800 space-y-4">
            <div class="space-y-1">
              <span class="text-xs font-bold text-amber-400 uppercase">Kokapet, Hyderabad</span>
              <h3 class="text-xl font-bold text-white">
                <a href="/projects/brigade-gateway-neopolis-kokapet-hyderabad" class="hover:text-amber-400">Brigade Gateway Neopolis</a>
              </h3>
              <p class="text-xs text-slate-400">By Brigade Group</p>
            </div>
            <p class="text-slate-300 text-sm">Luxury 3, 4, 5 &amp; 6 BHK apartments in Neopolis, Kokapet, Hyderabad with sky-high towers and world-class amenities.</p>
            <div class="pt-2">
              <a href="/projects/brigade-gateway-neopolis-kokapet-hyderabad" class="inline-block px-4 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs hover:bg-amber-500/20">
                View Project Details →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Why Buy Property in Kokapet?</h2>
        <div class="grid md:grid-cols-2 gap-4">
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Strong builder presence and RERA-approved launches in Kokapet.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Excellent ORR / Metro / IT-corridor connectivity from Kokapet.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Strong appreciation and 3-4% rental yields for premium 2 &amp; 3 BHK stock.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Top schools, hospitals and retail catchment within 5 km of Kokapet.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Naani Projects gets you builder-direct pricing — no buyer brokerage.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Verified inventory, exclusive launch alerts and WhatsApp-first support.
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Explore Similar Locations</h2>
        <div class="flex flex-wrap gap-3">
          <a href="/projects-in-narsingi" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Narsingi</a>
          <a href="/projects-in-financial-district" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Financial District</a>
          <a href="/projects-in-gachibowli" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Gachibowli</a>
          <a href="/projects-in-neopolis" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Neopolis</a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Frequently Asked Questions</h2>
        <div class="space-y-4 max-w-4xl">
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Why consider buying property in Kokapet, Hyderabad?</h3>
            <p class="text-slate-300 text-sm">Kokapet offers convenient access to IT corridors, Outer Ring Road connectivity, and growing social infrastructure, making it a popular choice for homebuyers and investors.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">What is the price range for apartments in Kokapet?</h3>
            <p class="text-slate-300 text-sm">Property prices in Kokapet vary based on builder, BHK configuration, floor area, and amenities. Contact Naani Projects on WhatsApp for updated pricing on specific projects.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Which developers have active projects in Kokapet?</h3>
            <p class="text-slate-300 text-sm">Developers active in Kokapet include Aparna, Brigade, Prestige, My Home, Rajapushpa, Candeur, Anuhar, and Team4. You can compare their floor plans and status on Naani Projects.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Are ready-to-move flats available in Kokapet?</h3>
            <p class="text-slate-300 text-sm">Yes, Kokapet has both ready-to-move and under-construction projects. Share your preferred timeline on WhatsApp at +91 94939 43946 to get matching options.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Is Kokapet suitable for rental income?</h3>
            <p class="text-slate-300 text-sm">Kokapet sees regular rental interest due to its proximity to IT hubs and office corridors. Rental returns depend on unit size, furnishings, and project location.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">How can I schedule a site visit in Kokapet?</h3>
            <p class="text-slate-300 text-sm">Select any project on our website or message +91 94939 43946 on WhatsApp with your preferred date and time to arrange a site visit.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Do buyers pay any advisory fees to Naani Projects?</h3>
            <p class="text-slate-300 text-sm">No, our project discovery and advisory service is free for homebuyers.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-24 bg-[#0B101D]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Explore Hyderabad Properties</h2>
        <p class="text-slate-300">Browse active listings, compare locations, or speak directly with an advisor.</p>
        <div class="flex flex-wrap justify-center gap-6 text-sm font-semibold text-amber-400">
          <a href="/projects" class="hover:underline">Browse Projects</a>
          <a href="/hyderabad" class="hover:underline">Hyderabad Properties</a>
          <a href="/hyderabad/2-bhk-flats" class="hover:underline">2 BHK Flats in Hyderabad</a>
          <a href="/hyderabad/3-bhk-flats" class="hover:underline">3 BHK Flats in Hyderabad</a>
          <a href="/about-us" class="hover:underline">About Naani Projects</a>
          <a href="/list-your-property" class="hover:underline">List Your Property</a>
          <a href="/contact-us" class="hover:underline">Contact Us</a>
        </div>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;

// Static pre-rendered crawlable HTML content for /projects-in-tellapur
const TELLAPUR_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects-in-tellapur#breadcrumb",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://www.naani.in/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Projects",
        "item": "https://www.naani.in/projects"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "Tellapur",
        "item": "https://www.naani.in/projects-in-tellapur"
      }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": "https://www.naani.in/projects-in-tellapur#webpage",
    "url": "https://www.naani.in/projects-in-tellapur",
    "name": "Projects in Tellapur, Hyderabad | Apartments & Homes | Naani Projects",
    "description": "Compare residential projects, apartments, and gated layouts in Tellapur, Hyderabad. View floor plans, location advantages, and project details.",
    "isPartOf": {
      "@id": "https://www.naani.in/#website"
    },
    "about": {
      "@id": "https://www.naani.in/#organization"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": "https://www.naani.in/projects-in-tellapur#itemlist",
    "name": "Projects in Tellapur, Hyderabad",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "url": "https://www.naani.in/projects/prestige-golden-grove-hyderabad",
        "name": "Prestige Golden Grove"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "url": "https://www.naani.in/projects/rajapushpa-sierra-tellapur-hyderabad",
        "name": "Rajapushpa Sierra"
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="hover:text-amber-400">About Us</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <nav aria-label="Breadcrumb" class="w-full bg-[#0B101D] border-b border-slate-800/80 py-3 px-4 sm:px-8 lg:px-12 text-xs text-slate-400">
    <div class="max-w-6xl mx-auto flex items-center gap-2">
      <a href="/" class="hover:text-amber-400">Home</a>
      <span>/</span>
      <a href="/projects" class="hover:text-amber-400">Projects</a>
      <span>/</span>
      <span class="text-amber-400 font-medium">Tellapur</span>
    </div>
  </nav>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-[0.2em]">Hyderabad Properties</span>
        <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
          Projects in Tellapur – <span class="text-amber-400">Luxury Apartments &amp; Homes</span>
        </h1>
        <p class="text-base sm:text-lg md:text-xl text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          Tellapur is a growing residential corridor in West Hyderabad, popular with families seeking gated communities with access to the ORR and nearby international schools.
        </p>
        <div class="flex flex-wrap justify-center gap-4 pt-4">
          <a href="https://wa.me/919493943946?text=Hi%2C%20share%20top%20projects%20in%20Tellapur%2C%20Hyderabad." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg">
            WhatsApp for Tellapur Projects
          </a>
          <a href="tel:+919493943946" class="px-6 py-3 rounded-xl bg-slate-900 border border-amber-500/40 text-amber-400 font-bold text-sm">
            Call +91 94939 43946
          </a>
          <a href="https://wa.me/919493943946?text=Hi%2C%20I%20want%20to%20book%20a%20site%20visit%20in%20Tellapur." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold text-sm">
            Book Site Visit
          </a>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto pt-6 text-center">
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Active Projects</p>
            <p class="font-bold text-amber-400 text-lg">2+</p>
          </div>
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Configurations</p>
            <p class="font-bold text-white text-lg">2/3/4 BHK</p>
          </div>
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Location</p>
            <p class="font-bold text-white text-lg">Tellapur, HYD</p>
          </div>
          <div class="p-4 rounded-xl bg-[#0F1629] border border-slate-800">
            <p class="text-xs text-slate-400">Possession</p>
            <p class="font-bold text-white text-lg">2025–2028</p>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Featured Projects in Tellapur</h2>
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div class="p-6 rounded-2xl bg-[#0F1629] border border-slate-800 space-y-4">
            <div class="space-y-1">
              <span class="text-xs font-bold text-amber-400 uppercase">Tellapur, Hyderabad</span>
              <h3 class="text-xl font-bold text-white">
                <a href="/projects/prestige-golden-grove-hyderabad" class="hover:text-amber-400">Prestige Golden Grove</a>
              </h3>
              <p class="text-xs text-slate-400">By Prestige Group</p>
            </div>
            <p class="text-slate-300 text-sm">Premium 2, 3 &amp; 4 BHK luxury apartments in Tellapur near ORR. 28.7 acres, 10 towers, top-class clubhouse.</p>
            <div class="pt-2">
              <a href="/projects/prestige-golden-grove-hyderabad" class="inline-block px-4 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs hover:bg-amber-500/20">
                View Project Details →
              </a>
            </div>
          </div>

          <div class="p-6 rounded-2xl bg-[#0F1629] border border-slate-800 space-y-4">
            <div class="space-y-1">
              <span class="text-xs font-bold text-amber-400 uppercase">Tellapur, Hyderabad</span>
              <h3 class="text-xl font-bold text-white">
                <a href="/projects/rajapushpa-sierra-tellapur-hyderabad" class="hover:text-amber-400">Rajapushpa Sierra</a>
              </h3>
              <p class="text-xs text-slate-400">By Rajapushpa Properties</p>
            </div>
            <p class="text-slate-300 text-sm">G+49 luxury 2 &amp; 3 BHK apartments in Tellapur, Hyderabad with 1.5 lakh sft clubhouse near Gachibowli.</p>
            <div class="pt-2">
              <a href="/projects/rajapushpa-sierra-tellapur-hyderabad" class="inline-block px-4 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs hover:bg-amber-500/20">
                View Project Details →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Why Buy Property in Tellapur?</h2>
        <div class="grid md:grid-cols-2 gap-4">
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Strong builder presence and RERA-approved launches in Tellapur.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Excellent ORR / Metro / IT-corridor connectivity from Tellapur.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Strong appreciation and 3-4% rental yields for premium 2 &amp; 3 BHK stock.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Top schools, hospitals and retail catchment within 5 km of Tellapur.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Naani Projects gets you builder-direct pricing — no buyer brokerage.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Verified inventory, exclusive launch alerts and WhatsApp-first support.
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Explore Similar Locations</h2>
        <div class="flex flex-wrap gap-3">
          <a href="/projects-in-bachupally" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Bachupally</a>
          <a href="/projects-in-kollur" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Kollur</a>
          <a href="/projects-in-narsingi" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Narsingi</a>
          <a href="/projects-in-gachibowli" class="px-4 py-2 rounded-full border border-amber-500/30 text-amber-400 font-medium text-sm hover:bg-amber-500/10">Projects in Gachibowli</a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Frequently Asked Questions</h2>
        <div class="space-y-4 max-w-4xl">
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Why consider buying property in Tellapur, Hyderabad?</h3>
            <p class="text-slate-300 text-sm">Tellapur offers convenient access to IT corridors, Outer Ring Road connectivity, and growing social infrastructure, making it a popular choice for homebuyers and investors.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">What is the price range for apartments in Tellapur?</h3>
            <p class="text-slate-300 text-sm">Property prices in Tellapur vary based on builder, BHK configuration, floor area, and amenities. Contact Naani Projects on WhatsApp for updated pricing on specific projects.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Which developers have active projects in Tellapur?</h3>
            <p class="text-slate-300 text-sm">Developers active in Tellapur include Aparna, Brigade, Prestige, My Home, Rajapushpa, Candeur, Anuhar, and Team4. You can compare their floor plans and status on Naani Projects.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Are ready-to-move flats available in Tellapur?</h3>
            <p class="text-slate-300 text-sm">Yes, Tellapur has both ready-to-move and under-construction projects. Share your preferred timeline on WhatsApp at +91 94939 43946 to get matching options.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Is Tellapur suitable for rental income?</h3>
            <p class="text-slate-300 text-sm">Tellapur sees regular rental interest due to its proximity to IT hubs and office corridors. Rental returns depend on unit size, furnishings, and project location.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">How can I schedule a site visit in Tellapur?</h3>
            <p class="text-slate-300 text-sm">Select any project on our website or message +91 94939 43946 on WhatsApp with your preferred date and time to arrange a site visit.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Do buyers pay any advisory fees to Naani Projects?</h3>
            <p class="text-slate-300 text-sm">No, our project discovery and advisory service is free for homebuyers.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-24 bg-[#0B101D]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-white">Explore Hyderabad Properties</h2>
        <p class="text-slate-300">Browse active listings, compare locations, or speak directly with an advisor.</p>
        <div class="flex flex-wrap justify-center gap-6 text-sm font-semibold text-amber-400">
          <a href="/projects" class="hover:underline">Browse Projects</a>
          <a href="/hyderabad" class="hover:underline">Hyderabad Properties</a>
          <a href="/hyderabad/2-bhk-flats" class="hover:underline">2 BHK Flats in Hyderabad</a>
          <a href="/hyderabad/3-bhk-flats" class="hover:underline">3 BHK Flats in Hyderabad</a>
          <a href="/about-us" class="hover:underline">About Naani Projects</a>
          <a href="/list-your-property" class="hover:underline">List Your Property</a>
          <a href="/contact-us" class="hover:underline">Contact Us</a>
        </div>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;

function generateLocationPrerenderHtml(locationSlug: string, locName: string): string {
  const canonical = `${SITE}/projects-in-${locationSlug}`;
  const intro = `Discover the best premium and luxury residential projects in ${locName}, Hyderabad — handpicked, RERA-verified and curated by Naani Projects.`;

  return `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "${canonical}#breadcrumb",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "${SITE}/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Projects",
        "item": "${SITE}/projects"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "${locName}",
        "item": "${canonical}"
      }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": "${canonical}#webpage",
    "url": "${canonical}",
    "name": "Projects in ${locName}, Hyderabad | Apartments & Homes | Naani Projects",
    "description": "Compare residential projects, apartments, and gated layouts in ${locName}, Hyderabad. View floor plans, location advantages, and project details.",
    "isPartOf": {
      "@id": "${SITE}/#website"
    },
    "about": {
      "@id": "${SITE}/#organization"
    }
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="hover:text-amber-400">About Us</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <nav aria-label="Breadcrumb" class="w-full bg-[#0B101D] border-b border-slate-800/80 py-3 px-4 sm:px-8 lg:px-12 text-xs text-slate-400">
    <div class="max-w-6xl mx-auto flex items-center gap-2">
      <a href="/" class="hover:text-amber-400">Home</a>
      <span>/</span>
      <a href="/projects" class="hover:text-amber-400">Projects</a>
      <span>/</span>
      <span class="text-amber-400 font-medium">${locName}</span>
    </div>
  </nav>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-[0.2em]">Hyderabad Properties</span>
        <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
          Projects in ${locName} – <span class="text-amber-400">Luxury Apartments &amp; Homes</span>
        </h1>
        <p class="text-base sm:text-lg md:text-xl text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          ${intro}
        </p>
        <div class="flex flex-wrap justify-center gap-4 pt-4">
          <a href="https://wa.me/919493943946?text=Hi%2C%20share%20top%20projects%20in%20${encodeURIComponent(locName)}%2C%20Hyderabad." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg">
            WhatsApp for ${locName} Projects
          </a>
          <a href="tel:+919493943946" class="px-6 py-3 rounded-xl bg-slate-900 border border-amber-500/40 text-amber-400 font-bold text-sm">
            Call +91 94939 43946
          </a>
          <a href="https://wa.me/919493943946?text=Hi%2C%20I%20want%20to%20book%20a%20site%20visit%20in%20${encodeURIComponent(locName)}." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold text-sm">
            Book Site Visit
          </a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Why Buy Property in ${locName}?</h2>
        <div class="grid md:grid-cols-2 gap-4">
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Strong builder presence and RERA-approved launches in ${locName}.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Excellent ORR / Metro / IT-corridor connectivity from ${locName}.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Strong appreciation and 3-4% rental yields for premium 2 &amp; 3 BHK stock.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Top schools, hospitals and retail catchment within 5 km of ${locName}.
          </div>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#090D16] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Frequently Asked Questions</h2>
        <div class="space-y-4 max-w-4xl">
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">Why consider buying property in ${locName}, Hyderabad?</h3>
            <p class="text-slate-300 text-sm">${locName} offers convenient access to IT corridors, Outer Ring Road connectivity, and growing social infrastructure, making it a popular choice for homebuyers and investors.</p>
          </div>
          <div class="p-6 rounded-xl bg-[#0B101D] border border-slate-800 space-y-1">
            <h3 class="text-lg font-bold text-white">How can I schedule a site visit in ${locName}?</h3>
            <p class="text-slate-300 text-sm">Select any project on our website or message +91 94939 43946 on WhatsApp with your preferred date and time to arrange a site visit.</p>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;
}

function generateBuilderPrerenderHtml(builderSlug: string, builderName: string): string {
  const canonical = `${SITE}/${builderSlug}-projects-hyderabad`;
  const intro = `${builderName} is a top real estate developer in Hyderabad delivering RERA-compliant residential developments, gated communities, and luxury apartments.`;

  return `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "${canonical}#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "${SITE}/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "${SITE}/projects" },
      { "@type": "ListItem", "position": 3, "name": "${builderName}", "item": "${canonical}" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "${canonical}#organization",
    "name": "${builderName}",
    "url": "${canonical}",
    "description": "${intro}"
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="hover:text-amber-400">About Us</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <nav aria-label="Breadcrumb" class="w-full bg-[#0B101D] border-b border-slate-800/80 py-3 px-4 sm:px-8 lg:px-12 text-xs text-slate-400">
    <div class="max-w-6xl mx-auto flex items-center gap-2">
      <a href="/" class="hover:text-amber-400">Home</a>
      <span>/</span>
      <a href="/projects" class="hover:text-amber-400">Projects</a>
      <span>/</span>
      <span class="text-amber-400 font-medium">${builderName}</span>
    </div>
  </nav>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-[0.2em]">Builder Spotlight</span>
        <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
          ${builderName} Projects in Hyderabad – <span class="text-amber-400">Luxury Apartments &amp; Homes</span>
        </h1>
        <p class="text-base sm:text-lg md:text-xl text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          ${intro}
        </p>
        <div class="flex flex-wrap justify-center gap-4 pt-4">
          <a href="https://wa.me/919493943946?text=Hi%2C%20share%20all%20${encodeURIComponent(builderName)}%20projects%20in%20Hyderabad." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg">
            WhatsApp for ${builderName} Projects
          </a>
          <a href="tel:+919493943946" class="px-6 py-3 rounded-xl bg-slate-900 border border-amber-500/40 text-amber-400 font-bold text-sm">
            Call +91 94939 43946
          </a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Why Choose ${builderName} in Hyderabad?</h2>
        <div class="grid md:grid-cols-2 gap-4">
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            RERA-compliant construction standards and transparent booking terms.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Prime location selections in high-growth Hyderabad IT corridors.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Resort-style amenities, clubhouse facilities, and high resale demand.
          </div>
          <div class="p-5 rounded-xl bg-[#0B101D] border border-slate-800 text-sm text-slate-300">
            Direct pricing advantages and instant floor plan assistance with Naani Projects.
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;
}

function generateProjectPrerenderHtml(projectSlug: string, projectTitle: string): string {
  const canonical = `${SITE}/projects/${projectSlug}`;
  const intro = `${projectTitle} is a premier residential property in Hyderabad offering modern floor plans, gated community amenities, and strategic connectivity.`;

  return `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "${canonical}#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "${SITE}/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "${SITE}/projects" },
      { "@type": "ListItem", "position": 3, "name": "${projectTitle}", "item": "${canonical}" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    "@id": "${canonical}#listing",
    "name": "${projectTitle}",
    "description": "${intro}",
    "url": "${canonical}",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Hyderabad",
      "addressRegion": "Telangana",
      "addressCountry": "IN"
    }
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="hover:text-amber-400">About Us</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <nav aria-label="Breadcrumb" class="w-full bg-[#0B101D] border-b border-slate-800/80 py-3 px-4 sm:px-8 lg:px-12 text-xs text-slate-400">
    <div class="max-w-6xl mx-auto flex items-center gap-2">
      <a href="/" class="hover:text-amber-400">Home</a>
      <span>/</span>
      <a href="/projects" class="hover:text-amber-400">Projects</a>
      <span>/</span>
      <span class="text-amber-400 font-medium">${projectTitle}</span>
    </div>
  </nav>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-[0.2em]">Verified Project</span>
        <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
          ${projectTitle} – <span class="text-amber-400">Luxury Apartments in Hyderabad</span>
        </h1>
        <p class="text-base sm:text-lg md:text-xl text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          ${intro}
        </p>
        <div class="flex flex-wrap justify-center gap-4 pt-4">
          <a href="https://wa.me/919493943946?text=Hi%2C%20I'm%20interested%20in%20${encodeURIComponent(projectTitle)}.%20Please%20share%20price%20and%20floor%20plans." target="_blank" rel="noopener noreferrer" class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg">
            WhatsApp for Floor Plans
          </a>
          <a href="tel:+919493943946" class="px-6 py-3 rounded-xl bg-slate-900 border border-amber-500/40 text-amber-400 font-bold text-sm">
            Call +91 94939 43946
          </a>
        </div>
      </div>
    </section>

    <section class="py-16 md:py-20 bg-[#0B101D] border-b border-slate-800/60">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
        <h2 class="text-2xl sm:text-3xl font-bold text-white">Project Overview &amp; Highlights</h2>
        <p class="text-slate-300 text-base leading-relaxed">
          ${projectTitle} is designed for homebuyers seeking luxury living, strategic location connectivity, and high potential rental yields. Review pricing, specifications, and site visit options with Naani Projects.
        </p>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;
}

function generateCategoryPrerenderHtml(categoryPath: string, categoryTitle: string): string {
  const canonical = `${SITE}${categoryPath}`;
  const intro = `Explore verified residential properties, flats, and luxury apartments in ${categoryTitle} with Naani Projects.`;

  return `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "${canonical}#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "${SITE}/" },
      { "@type": "ListItem", "position": 2, "name": "Hyderabad", "item": "${SITE}/hyderabad" },
      { "@type": "ListItem", "position": 3, "name": "${categoryTitle}", "item": "${canonical}" }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/about-us" class="hover:text-amber-400">About Us</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>

  <main>
    <section class="py-16 md:py-24 bg-gradient-to-b from-[#090D16] via-[#0D1322] to-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <h1 class="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white leading-tight">
          ${categoryTitle} – <span class="text-amber-400">Properties &amp; Apartments</span>
        </h1>
        <p class="text-base sm:text-lg text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto">
          ${intro}
        </p>
      </div>
    </section>
  </main>

  <footer class="py-8 bg-[#090D16] border-t border-slate-800/80 text-center text-xs text-slate-500">
    <p>© Naani Projects. All rights reserved. Hyderabad Real Estate Experts.</p>
  </footer>
</div>`;
}

const CANNY_ARAVINDAM_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/canny-aravindam#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Bowrampet", "item": "https://www.naani.in/projects-in-bowrampet" },
      { "@type": "ListItem", "position": 4, "name": "Canny Aravindam", "item": "https://www.naani.in/projects/canny-aravindam" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/canny-aravindam#project",
    "name": "Canny Aravindam",
    "url": "https://www.naani.in/projects/canny-aravindam",
    "description": "Canny Aravindam in Bowrampet, Hyderabad. Discover 2 & 3 BHK luxury residences across 3 acres with 3 towers (G+9), 340 flats, no common walls, and a signature 5-level 17,000 sq.ft. clubhouse near ORR Exit 4A.",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Bowrampet",
      "addressRegion": "Telangana",
      "postalCode": "500043",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Canny Life Spaces"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/canny-aravindam#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "What is Canny Aravindam?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Canny Aravindam is a luxury 2 and 3 BHK gated community in Bowrampet, Hyderabad, spanning 3 acres with 3 towers (G+9), 340 flats, and a 5-level clubhouse."
        }
      },
      {
        "@type": "Question",
        "name": "Where is Canny Aravindam located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Canny Aravindam is situated in Bowrampet, Hyderabad, near ORR Exit 4A, within ~30 minutes of Miyapur, Kukatpally, and HITEC City."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations are available at Canny Aravindam?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Canny Aravindam offers 2 BHK flats (1,250–1,285 sq.ft.) and 3 BHK flats (1,505–2,300 sq.ft.) designed with no common walls."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number for Canny Aravindam?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Canny Aravindam is TS RERA approved with registration number P02200007242."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/hyderabad" class="hover:text-amber-400">Hyderabad Hub</a>
        <a href="/projects-in-bowrampet" class="hover:text-amber-400">Bowrampet</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">TS RERA APPROVED P02200007242 • Bowrampet, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Canny Aravindam – <span class="text-amber-400">2 &amp; 3 BHK Apartments in Bowrampet</span></h1>
        <p class="text-lg text-slate-200">Luxury Gated Community by Canny Life Spaces</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          3 Acres • 3 Towers (G+9) • 340 Flats • 60% Open Space • No Common Walls • 5-Level Clubhouse • Near ORR Exit 4A
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20want%20price%20and%20floor%20plans%20for%20Canny%20Aravindam." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Current Price</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const CANDEUR_ARBORA_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/candeur-arbora#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Kukatpally", "item": "https://www.naani.in/projects-in-kukatpally" },
      { "@type": "ListItem", "position": 4, "name": "Candeur Arbora", "item": "https://www.naani.in/projects/candeur-arbora" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/candeur-arbora#project",
    "name": "Candeur Arbora",
    "url": "https://www.naani.in/projects/candeur-arbora",
    "description": "Candeur Arbora in Kukatpally, Hyderabad. Discover 3 BHK luxury high-rise residences across 20 acres with multiple towers (G+25), 1.35 lakh sq.ft. clubhouse, and 4.3-acre central courtyard off Green Hills Road near IDL Lake.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Off Green Hills Road, Near IDL Lake",
      "addressLocality": "Kukatpally",
      "addressRegion": "Telangana",
      "postalCode": "500072",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Candeur Constructions"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/candeur-arbora#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Where is Candeur Arbora located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Candeur Arbora is situated off Green Hills Road, Kukatpally, Hyderabad, near IDL Lake and opposite Rainbow Vistas, 15 minutes from HITEC City."
        }
      },
      {
        "@type": "Question",
        "name": "What is the starting price for Candeur Arbora Kukatpally?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pricing starts provisionally from ₹1.3 Cr onwards for 3 BHK luxury residences, subject to developer confirmation and launch payment plans."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number for Candeur Arbora?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Candeur Arbora is TG RERA registered under registration numbers P02200011362 and P02200011363."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-kukatpally" class="hover:text-amber-400">Kukatpally</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">TG RERA P02200011362 &amp; P02200011363 • Kukatpally, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Candeur Arbora – <span class="text-amber-400">Luxury 3 BHK High-Rise in Kukatpally</span></h1>
        <p class="text-lg text-slate-200">20-Acre Gated Township by Candeur Constructions • Starting ₹1.3 Cr Onwards</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Multiple G+25 Towers • 1.35 Lakh Sq.Ft. Clubhouse • 4.3-Acre Central Courtyard • 50+ Amenities • Off Green Hills Road near IDL Lake
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20want%20price%20and%20floor%20plans%20for%20Candeur%20Arbora." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Latest Price &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const APARNA_SERENITY_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/aparna-serenity#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Kompally", "item": "https://www.naani.in/projects-in-kompally" },
      { "@type": "ListItem", "position": 4, "name": "Aparna Serenity", "item": "https://www.naani.in/projects/aparna-serenity" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/aparna-serenity#project",
    "name": "Aparna Serenity",
    "url": "https://www.naani.in/projects/aparna-serenity",
    "description": "Aparna Serenity by Aparna Constructions in Brundavan Colony, Kompally, North Hyderabad. Spread across 22.45 acres with 22 mid-rise towers (G+9), 80% open greens, zero common walls, and dual-hub clubhouses.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Brundavan Colony, Off NH-44",
      "addressLocality": "Kompally",
      "addressRegion": "Telangana",
      "postalCode": "500014",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Aparna Constructions"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/aparna-serenity#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "What is Aparna Serenity and where is it located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Aparna Serenity is a 22.45-acre ready-to-move-in luxury residential township by Aparna Constructions located in Brundavan Colony, Kompally, North Hyderabad, off NH-44."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number for Aparna Serenity?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Aparna Serenity is registered under Telangana RERA with registration number TS RERA No. P02200002386."
        }
      },
      {
        "@type": "Question",
        "name": "What is the price range and configurations at Aparna Serenity?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Aparna Serenity offers 2, 2.5, 3, and 4 BHK luxury residences (1,335 to 2,730 sq.ft.) with indicative market pricing ranging from ₹1.10 Cr to ₹2.50 Cr+ (~₹9,650+/sq.ft.)."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-kompally" class="hover:text-amber-400">Kompally</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-widest">Ready to Move • TS RERA P02200002386 • Kompally, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Aparna Serenity – <span class="text-amber-400">Resort-Scale Mid-Rise Living in Kompally</span></h1>
        <p class="text-lg text-slate-200">22.45-Acre Ready-to-Move Township by Aparna Constructions • 2, 2.5, 3 &amp; 4 BHK from ₹1.10 Cr</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          22 Mid-Rise Towers (G+9) • 1,499 Residences • 80% Open Green Space • Zero Common Walls • 50,290 Sq.Ft. Dual-Hub Clubhouses • Brundavan Colony, Off NH-44
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Aparna%20Serenity%20Kompally.%20Please%20share%20verified%20resale%20inventory%20and%20pricing." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Latest Price &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const CYBERCITY_STONE_RIDGE_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/cybercity-stone-ridge#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Moosapet", "item": "https://www.naani.in/projects-in-moosapet" },
      { "@type": "ListItem", "position": 4, "name": "Cybercity Stone Ridge", "item": "https://www.naani.in/projects/cybercity-stone-ridge" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/cybercity-stone-ridge#project",
    "name": "Cybercity Stone Ridge",
    "url": "https://www.naani.in/projects/cybercity-stone-ridge",
    "description": "Cybercity Stone Ridge on Green Hills Road, Moosapet, near HITEC City, Hyderabad. 12.33 acres with 6 towers (25-27 floors), 70%+ open space, vehicle-free podium deck, and 66,000 sq.ft. 6-level clubhouse.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Green Hills Road, Sevalal Nagar",
      "addressLocality": "Moosapet",
      "addressRegion": "Telangana",
      "postalCode": "500018",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Cybercity Builders & Developers Pvt. Ltd."
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/cybercity-stone-ridge#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "What is Cybercity Stone Ridge and where is it located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Cybercity Stone Ridge is an under-construction luxury high-rise gated community developed by Cybercity Builders on Green Hills Road in Moosapet, near HITEC City, Hyderabad. It spans 12.33 acres with 6 towers (25 and 27 floors) and 1,424 apartments."
        }
      },
      {
        "@type": "Question",
        "name": "Who designed Cybercity Stone Ridge?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project is designed by master architect Hafeez Contractor with landscape architecture by CPG Asia."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number and expected possession?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Registered under TG RERA numbers P02200009747 and P02200009748. Launched in 2025, possession is scheduled between May and September 2030."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations and price range are available?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Stone Ridge offers 2 BHK (~1,300 sq.ft.), 3 BHK (1,650 – 2,760 sq.ft.), and 4 BHK (3,170 – 3,805 sq.ft.) luxury residences with base pricing from ₹1.08 Cr to ₹3.45 Cr (approx. ₹8,300 to ₹9,100 per sq.ft.)."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-moosapet" class="hover:text-amber-400">Moosapet</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Under Construction • TG RERA P02200009747 &amp; 9748 • Moosapet, Near HITEC City</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Cybercity Stone Ridge – <span class="text-amber-400">Luxury High-Rise in Moosapet</span></h1>
        <p class="text-lg text-slate-200">12.33-Acre Gated Community by Cybercity Builders • Designed by Hafeez Contractor • 2, 3 &amp; 4 BHK from ₹1.08 Cr</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          6 Residential Towers (25 &amp; 27 Floors) • 1,424 Residences • 70%+ Open Spaces with Vehicle-Free Podium Deck • 66,000 Sq.Ft. 6-Level Club Stone Ridge • Green Hills Road, Moosapet
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Cybercity%20Stone%20Ridge%20Moosapet.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Latest Price &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const VASAVI_ATLANTIS_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/vasavi-atlantis#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Narsingi", "item": "https://www.naani.in/projects-in-narsingi" },
      { "@type": "ListItem", "position": 4, "name": "Vasavi Atlantis", "item": "https://www.naani.in/projects/vasavi-atlantis" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/vasavi-atlantis#project",
    "name": "Vasavi Atlantis",
    "url": "https://www.naani.in/projects/vasavi-atlantis",
    "description": "Vasavi Atlantis is an ultra-high-rise luxury gated community in Narsingi, Hyderabad, adjacent to Nehru ORR near Financial District. Spanning 12.3 acres with 8 towers (40-45 floors), ~70% open spaces, and rare twin clubhouses.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Adjacent to Nehru Outer Ring Road, Narsingi",
      "addressLocality": "Narsingi",
      "addressRegion": "Telangana",
      "postalCode": "500075",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Vasavi Group (Vasavi Constructions LLP)"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/vasavi-atlantis#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "What is Vasavi Atlantis and where is it located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Vasavi Atlantis is an ultra-high-rise luxury residential gated township developed by Vasavi Group in Narsingi, Hyderabad, right off the Nehru Outer Ring Road (ORR) near the Financial District, spanning 12.3 acres across 8 towers (40 to 45 floors)."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number and delivery timeline?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Registered under TG RERA registration ID P02400003398. The project launched in late 2021 with phased possession running through August 2028."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations and sizes are available at Vasavi Atlantis?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The community offers 2 BHK (1,250 – 1,310 sq. ft.), 3 BHK (1,610 – 2,220 sq. ft.), and 3.5 & 4 BHK (2,450 – 3,330 sq. ft.) apartments with prices starting from ₹1.06 Cr up to ₹3.16 Cr+."
        }
      },
      {
        "@type": "Question",
        "name": "What unique amenities does Vasavi Atlantis provide?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Vasavi Atlantis introduces a rare twin-clubhouse model across North and South hubs, indoor temperature-controlled and outdoor swimming pools, lakefront viewing deck, business co-working spaces, and 4 basement parking levels."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-narsingi" class="hover:text-amber-400">Narsingi</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Under Construction • TG RERA P02400003398 • Narsingi, Near Financial District</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Vasavi Atlantis – <span class="text-amber-400">45-Storey Luxury Living in Narsingi</span></h1>
        <p class="text-lg text-slate-200">12.3-Acre Gated Community by Vasavi Group • 8 Towers (40-45 Floors) • 2, 3, 3.5 &amp; 4 BHK from ₹1.06 Cr</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Staggered Wavering Skyline Facades • ~70% Open Space &amp; Lakefront Deck • Rare Twin Clubhouses • 4 Basements with EV Charging • Direct Nehru ORR Access
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Vasavi%20Atlantis%20Narsingi.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Latest Price &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const PAVANI_STARLIT_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/pavani-starlit-miyapur#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Miyapur", "item": "https://www.naani.in/projects-in-miyapur" },
      { "@type": "ListItem", "position": 4, "name": "Pavani Starlit", "item": "https://www.naani.in/projects/pavani-starlit-miyapur" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/pavani-starlit-miyapur#project",
    "name": "Pavani Starlit",
    "url": "https://www.naani.in/projects/pavani-starlit-miyapur",
    "description": "Pavani Starlit is a premium residential apartment community by Sai Sravanthi Infra Projects in Maqtha Mahaboobpet, Miyapur, Hyderabad. Featuring 2, 2.5 and 3 BHK homes across ~3 acres with 45,000+ sq. ft. of amenities. Registered under TG RERA ID P02400008769.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Maqtha Mahaboobpet, Miyapur",
      "addressLocality": "Miyapur",
      "addressRegion": "Telangana",
      "postalCode": "500049",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Sai Sravanthi Infra Projects Private Limited"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/pavani-starlit-miyapur#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Where is Pavani Starlit located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Starlit is located in Maqtha Mahaboobpet, Miyapur, Hyderabad, Telangana 500049, near the Miyapur Metro Station and Western Hyderabad IT corridor."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number and expected possession?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Registered under TG RERA ID P02400008769. Expected possession is scheduled for 2029 as per provisional disclosures."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations and sizes are available?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Starlit offers 2 BHK (1,275 – 1,471 sq. ft.), 2.5 BHK (1,348 – 1,590 sq. ft.), and 3 BHK (1,604 – 2,139 sq. ft.) apartments."
        }
      },
      {
        "@type": "Question",
        "name": "What amenities does Pavani Starlit provide?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Features over 45,000 sq. ft. of amenities including a modern clubhouse, swimming pool, gymnasium, yoga room, business lounge, indoor sports, and landscaped gardens."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-miyapur" class="hover:text-amber-400">Miyapur</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Under Construction • TG RERA P02400008769 • Maqtha Mahaboobpet, Miyapur</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Pavani Starlit – <span class="text-amber-400">Premium Apartments in Miyapur</span></h1>
        <p class="text-lg text-slate-200">~3-Acre Community by Sai Sravanthi Infra Projects • 3 Towers (G+10) • 2, 2.5 &amp; 3 BHK</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Thoughtfully Planned 1,275 – 2,139 Sq.Ft. Residences • ~70% Open Spaces • 45,000+ Sft Amenities • 5–7 Mins to Miyapur Metro Station
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Pavani%20Starlit%20Miyapur.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Latest Price &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const PAVANI_FELICITY_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/pavani-felicity-nizampet#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Nizampet", "item": "https://www.naani.in/projects-in-nizampet" },
      { "@type": "ListItem", "position": 4, "name": "Pavani Felicity", "item": "https://www.naani.in/projects/pavani-felicity-nizampet" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/pavani-felicity-nizampet#project",
    "name": "Pavani Felicity",
    "url": "https://www.naani.in/projects/pavani-felicity-nizampet",
    "description": "Pavani Felicity is a premium high-rise residential apartment development by Pavani Infra in Nizampet, Hyderabad. Featuring exclusive 3 BHK residences across ~2.5 acres with 23 residential floors. Registered under TG RERA ID P02200005477.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Opposite Sapthapadi Convention Centre, Near Hill County, Nizampet",
      "addressLocality": "Nizampet",
      "addressRegion": "Telangana",
      "postalCode": "500090",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Pavani Infra"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/pavani-felicity-nizampet#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Where is Pavani Felicity located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Felicity is located in Nizampet, Hyderabad, opposite Sapthapadi Convention Centre and adjacent to Hill County, offering quick access to Bachupally, JNTU, and Miyapur Metro."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number and expected possession?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Felicity is registered under TG RERA ID P02200005477. The provisional RERA-linked target date is October 2028."
        }
      },
      {
        "@type": "Question",
        "name": "What apartment configurations and sizes are available at Pavani Felicity?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Felicity exclusively offers 3 BHK apartments with 12 published sizes ranging from 1,561 to 2,514 sq. ft."
        }
      },
      {
        "@type": "Question",
        "name": "What amenities are featured at Pavani Felicity?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Felicity features a multi-level clubhouse, swimming pool, gymnasium, co-working space, yoga studio, sports courts, reflexology path, and 24/7 security."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#090D16] text-slate-100 font-sans">
  <header class="w-full bg-[#090D16] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-nizampet" class="hover:text-amber-400">Nizampet</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#090D16]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Under Construction • TG RERA P02200005477 • Nizampet, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Pavani Felicity – <span class="text-amber-400">Premium 3 BHK Apartments in Nizampet</span></h1>
        <p class="text-lg text-slate-200">~2.5-Acre Community by Pavani Infra • Single Residential Tower (23 Floors) • Exclusive 3 BHK</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Thoughtfully Designed 1,561 – 2,514 Sq.Ft. Residences • ~65% Open Spaces • Multi-Level Clubhouse • Opposite Sapthapadi Convention Centre, Near Hill County
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Pavani%20Felicity%20Nizampet.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Latest Price &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const PAVANI_MIRAI_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/pavani-mirai-financial-district#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Financial District", "item": "https://www.naani.in/projects-in-financial-district" },
      { "@type": "ListItem", "position": 4, "name": "Pavani Mirai", "item": "https://www.naani.in/projects/pavani-mirai-financial-district" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/pavani-mirai-financial-district#project",
    "name": "Pavani Mirai",
    "url": "https://www.naani.in/projects/pavani-mirai-financial-district",
    "description": "Pavani Mirai is an ultra-luxury 55-storey single mono skyscraper in Puppalaguda, Financial District, Hyderabad by Pavani Infra. Featuring exclusive ~8,000 Sft Sky Residences, ~16,000 Sft Sky Mansions, 4 Sky Pods at ~720 feet, and 1,01,415 Sft 4-level clubhouse. Registered under TG RERA P02400007735.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Puppalaguda, Financial District",
      "addressLocality": "Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "500089",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Pavani Infra"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/pavani-mirai-financial-district#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Where is Pavani Mirai located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Mirai is located in Puppalaguda, Financial District, Hyderabad, offering seamless connectivity to Kokapet Neopolis, ORR Exit 4, and major IT campuses."
        }
      },
      {
        "@type": "Question",
        "name": "What is the RERA registration number and expected possession?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Mirai is registered under TG RERA ID P02400007735. The provisional RERA-linked target timeline is November 2028 to March 2029 (subject to official verification)."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations and sizes are available at Pavani Mirai?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Pavani Mirai exclusively offers 4 BHK Sky Residences ranging from 7,812 to 8,448 sq. ft. and 5 BHK Sky Mansion Duplexes spanning approximately 16,000 sq. ft."
        }
      },
      {
        "@type": "Question",
        "name": "What are the four Sky Pods?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The four Sky Pods (Terra, Aqua, Ignis, Ventus) are elevated pavilions perched at approximately 720 feet elevation, hosting private sky lounges, rooftop infinity pools, and panoramic horizon observation decks."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#060911] text-slate-100 font-sans">
  <header class="w-full bg-[#060911] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-financial-district" class="hover:text-amber-400">Financial District</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#060911]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Under Construction • TG RERA P02400007735 • Financial District, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Pavani Mirai – <span class="text-amber-400">Ultra-Luxury Sky Residences in Financial District</span></h1>
        <p class="text-lg text-slate-200">55-Storey Mono Skyscraper by Pavani Infra • 4 BHK Sky Residences &amp; 5 BHK Sky Mansions</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Expansive 7,812 – 16,000 Sq.Ft. Residences • Four Elemental Sky Pods at ~720 Feet • 1,01,415 Sq.Ft. Four-Level Clubhouse • Puppalaguda, Financial District
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Pavani%20Mirai%20Financial%20District.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Latest Price &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const URBANRISE_CLOUD33_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/urbanrise-on-cloud-33-bachupally#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Bachupally", "item": "https://www.naani.in/projects-in-bachupally" },
      { "@type": "ListItem", "position": 4, "name": "Urbanrise On Cloud 33", "item": "https://www.naani.in/projects/urbanrise-on-cloud-33-bachupally" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/urbanrise-on-cloud-33-bachupally#project",
    "name": "Urbanrise On Cloud 33",
    "url": "https://www.naani.in/projects/urbanrise-on-cloud-33-bachupally",
    "description": "Urbanrise On Cloud 33 is an expansive 9.16-acre luxury high-rise gated community on 200-ft Miyapur-Bachupally Main Road, Hyderabad by Urbanrise. Featuring 5 towers of 33 floors, ~85,000 Sft Moroccan clubhouse, ~70,000 Sft rooftop amenities across 10 sky lounges, Urbanrise Genius learning hub, and 3 & 4 BHK residences. Registered under TG RERA P02200003724.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "200-ft Miyapur-Bachupally Main Road, Bachupally",
      "addressLocality": "Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "500090",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Urbanrise"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/urbanrise-on-cloud-33-bachupally#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Where is Urbanrise On Cloud 33 located in Hyderabad?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Urbanrise On Cloud 33 is situated on the 200-ft Miyapur-Bachupally Main Road in Bachupally, Hyderabad, 10 minutes from Miyapur Metro Station and 8 minutes from Outer Ring Road (ORR Exits 4A/B)."
        }
      },
      {
        "@type": "Question",
        "name": "What is the TG RERA registration number?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project is registered with TG RERA under registration ID P02200003724."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations and sizes are available?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Urbanrise On Cloud 33 offers 3 BHK apartments (1,353 to 1,617 sq. ft.) and 4 BHK luxury residences (2,021 sq. ft.) across 5 high-rise towers of 33 floors each."
        }
      },
      {
        "@type": "Question",
        "name": "What are the key clubhouse and rooftop amenities?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The development features an ~85,000 sq. ft. Moroccan-themed luxury clubhouse, ~70,000 sq. ft. of rooftop amenities across 10 sky lounges (sky yoga, BBQ party bar, co-working, sky dining), and the Urbanrise Genius children's learning hub."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#060911] text-slate-100 font-sans">
  <header class="w-full bg-[#060911] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-bachupally" class="hover:text-amber-400">Bachupally</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#060911]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Ready to Move &amp; Under Construction • TG RERA P02200003724 • Bachupally, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Urbanrise On Cloud 33 – <span class="text-amber-400">3 &amp; 4 BHK Luxury High-Rise Residences</span></h1>
        <p class="text-lg text-slate-200">5 Towers • 33 Floors • 200-ft Miyapur–Bachupally Main Road • 1,200+ Families Residing</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          9.16-Acre Gated Community • ~85,000 Sq.Ft. Moroccan Luxury Clubhouse • ~70,000 Sq.Ft. Rooftop Amenities across 10 Sky Lounges • Urbanrise Genius Learning Hub • Hammock Park &amp; Central Park
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Urbanrise%20On%20Cloud%2033%20Bachupally.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Live Price Sheet &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const URBANRISE_SKYHABITAT_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/urbanrise-sky-habitat-miyapur#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Miyapur", "item": "https://www.naani.in/projects-in-miyapur" },
      { "@type": "ListItem", "position": 4, "name": "Urbanrise Sky Habitat", "item": "https://www.naani.in/projects/urbanrise-sky-habitat-miyapur" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/urbanrise-sky-habitat-miyapur#project",
    "name": "Urbanrise Sky Habitat",
    "url": "https://www.naani.in/projects/urbanrise-sky-habitat-miyapur",
    "description": "Urbanrise Sky Habitat is an ultra-luxury high-rise residential landmark spanning ~10.6 acres in Miyapur - Ameenpur, Hyderabad by Urbanrise (Alliance Group). Featuring 5 iconic towers rising 42 storeys (B+G+42), a signature 500-metre interconnected rooftop skywalk, 15 elevated sky lounges, ~1 Lakh Sft luxury clubhouse, ~70,000 Sft rooftop amenities, ~6 acres landscaped greens with Park by the Lake concept, Urbanrise Genius learning hub, and spacious 3 & 4 BHK residences. Registered under TG RERA P01100006655.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Ameenpur Road, Near Miyapur Metro, Ameenpur",
      "addressLocality": "Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "502032",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Urbanrise / Alliance Group"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/urbanrise-sky-habitat-miyapur#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Where is Urbanrise Sky Habitat located in Hyderabad?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Urbanrise Sky Habitat is strategically located on Ameenpur Road in the Miyapur-Ameenpur corridor of Hyderabad, minutes from Miyapur Metro Station, NH-65, and ORR Exit 4A (Sultanpur)."
        }
      },
      {
        "@type": "Question",
        "name": "What is the TG RERA registration number for Urbanrise Sky Habitat?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project is registered under Telangana RERA registration number P01100006655."
        }
      },
      {
        "@type": "Question",
        "name": "What is the signature 500-metre rooftop skywalk?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Urbanrise Sky Habitat features a signature 500-metre continuous skywalk physically interconnecting the crowns of all 5 42-storey residential towers, hosting 15 themed sky lounges and ~70,000 sq. ft. of rooftop amenities."
        }
      },
      {
        "@type": "Question",
        "name": "What apartment configurations and sizes are available at Sky Habitat?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project offers 3 BHK (1,333 to 1,839 sq. ft.) and 4 BHK (2,309 sq. ft.) luxury residences across 5 high-rise towers rising 42 storeys."
        }
      },
      {
        "@type": "Question",
        "name": "What are the scale and amenities of the clubhouse?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The development features an expansive ~1,00,000 sq. ft. (1 Lakh Sft) luxury clubhouse with resort-scale indoor sports, fitness centres, infinity pools, fine-dining lounges, and the Urbanrise Genius child development centre."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#070b14] text-slate-100 font-sans">
  <header class="w-full bg-[#070b14] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-miyapur" class="hover:text-amber-400">Miyapur</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#070b14]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Under Construction • TG RERA P01100006655 • Miyapur – Ameenpur, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Urbanrise Sky Habitat – <span class="text-amber-400">42-Floor Ultra-Luxury Residences</span></h1>
        <p class="text-lg text-slate-200">5 Towers • 42 Storeys • 500m Interconnected Skywalk • ~1 Lakh Sq.Ft. Clubhouse • 3 &amp; 4 BHK</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          10.6-Acre Landmark Community • 15 Rooftop Sky Lounges • ~70,000 Sq.Ft. Rooftop Amenities • ~6 Acres Landscaped Greens (Park by the Lake) • Ameenpur Lake Vistas • Urbanrise Genius Hub
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Urbanrise%20Sky%20Habitat%20Miyapur.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Live Price Sheet &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

const SUNYUGA_VANTARA_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/sunyuga-vantara#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Kompally", "item": "https://www.naani.in/projects-in-kompally" },
      { "@type": "ListItem", "position": 4, "name": "Sunyuga Vantara", "item": "https://www.naani.in/projects/sunyuga-vantara" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/sunyuga-vantara#project",
    "name": "Sunyuga Vantara",
    "url": "https://www.naani.in/projects/sunyuga-vantara",
    "description": "Sunyuga Vantara is a 6.5-acre nature-centric residential gated community along Apparel Park Road in the Dullapally–Kompally corridor of North Hyderabad by Sunyuga Infra Pvt. Ltd. Comprising 3 towers of 10 residential floors over 2 parking levels (cellar and stilt), 575 apartments in 2, 2.5 & 3 BHK formats (1,351 to 2,413 sq. ft.), 33,000 Sft G+3 clubhouse, and direct proximity to the 5,000-hectare reserve forest. Registered under TG RERA P02200009418.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Apparel Park Road, Near DRS International School, Dullapally",
      "addressLocality": "Kompally, Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "500014",
      "addressCountry": "IN"
    },
    "telephone": "+919493943946",
    "developer": {
      "@type": "Organization",
      "name": "Sunyuga Infra Private Limited"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/sunyuga-vantara#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Where is Sunyuga Vantara located in Hyderabad?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Sunyuga Vantara is located on Apparel Park Road, near DRS International School in Dullapally, within the Kompally corridor of North Hyderabad, adjacent to the 5,000-hectare reserve forest area."
        }
      },
      {
        "@type": "Question",
        "name": "What is the TG RERA registration number for Sunyuga Vantara?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project is registered with TG RERA under registration ID P02200009418 with validity through February 4, 2030."
        }
      },
      {
        "@type": "Question",
        "name": "What is the building structure and unit count?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The community spans 6.5 acres and comprises 575 residential apartments across 3 towers with 10 residential floors over 2 parking levels (cellar and stilt), plus a 33,000 Sft G+3 clubhouse."
        }
      },
      {
        "@type": "Question",
        "name": "What configurations and sizes are available at Sunyuga Vantara?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project offers 2 BHK (1,351 & 1,453 sq. ft.), 2.5 BHK (1,504 sq. ft.), 3 BHK with 2 Toilets (1,439 & 1,589 sq. ft.), and grand 3 BHK with 3 Toilets (1,612 to 2,413 sq. ft.)."
        }
      },
      {
        "@type": "Question",
        "name": "What are the features of the clubhouse?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The standalone 33,000 sq. ft. G+3 clubhouse features a rooftop swimming pool, terrace bar lounge, gym, yoga studio, spa, banquet hall, co-working suites, conference room, and indoor games."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#070b14] text-slate-100 font-sans">
  <header class="w-full bg-[#070b14] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-kompally" class="hover:text-amber-400">Kompally</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#070b14]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Under Construction • TG RERA P02200009418 • Kompally / Dullapally, Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Sunyuga Vantara – <span class="text-amber-400">2, 2.5 &amp; 3 BHK Nature-Centric Homes</span></h1>
        <p class="text-lg text-slate-200">6.5 Acres • 3 Towers • 10 Floors (2 Parking Levels) • 575 Units • 33,000 Sft G+3 Clubhouse</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Low-Density Living (88 Units/Acre) • 50%+ Open Green Landscape • Next to 5,000-Hectare Reserve Forest • Terrace Swimming Pool • In-Campus Temple
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Sunyuga%20Vantara%20Kompally.%20Please%20share%20current%20pricing%20and%20floor%20plans." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Request Live Price Sheet &amp; Floor Plans</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

// Static pre-rendered crawlable HTML content for /projects/brigade-kompally
const BRIGADE_KOMPALLY_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/brigade-kompally#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Kompally", "item": "https://www.naani.in/projects-in-kompally" },
      { "@type": "ListItem", "position": 4, "name": "Brigade Kompally", "item": "https://www.naani.in/projects/brigade-kompally" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/brigade-kompally#project",
    "name": "Brigade Kompally",
    "url": "https://www.naani.in/projects/brigade-kompally",
    "description": "Brigade Kompally is an upcoming ~5.6-acre premium residential gated community in Kompally, North Hyderabad by Brigade Enterprises Limited. Planned to offer 2, 3 and 4 BHK high-rise residences in modern towers under a Joint Development Agreement. TG RERA registration is under process.",
    "provider": {
      "@type": "Organization",
      "name": "Brigade Enterprises Limited",
      "alternateName": "Brigade Group",
      "url": "https://www.brigadegroup.com"
    },
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Kompally, Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "500014",
      "addressCountry": "IN"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/brigade-kompally#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Who is developing Brigade Kompally?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Brigade Kompally is being developed by Brigade Enterprises Limited (Brigade Group), one of India's premier listed real estate developers founded in 1986."
        }
      },
      {
        "@type": "Question",
        "name": "Where is Brigade Kompally located?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project is located in Kompally, Medchal-Malkajgiri District, North Hyderabad along the high-growth NH-44 corridor with direct transit access toward Nehru Outer Ring Road (ORR Exit 6 at Kandlakoya)."
        }
      },
      {
        "@type": "Question",
        "name": "What is the project land extent?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Brigade Enterprises Limited secured approximately 5.6 acres in Kompally under a Joint Development Agreement (JDA), as officially disclosed to the stock exchanges (BSE & NSE)."
        }
      },
      {
        "@type": "Question",
        "name": "Which configurations are planned?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The development is planned to offer premium 2 BHK, 3 BHK, and 4 BHK residential apartments in modern high-rise towers. Final typologies will be confirmed upon regulatory sanction."
        }
      },
      {
        "@type": "Question",
        "name": "What is the current TG RERA status?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "TG RERA registration is currently in process. In accordance with the Real Estate (Regulation and Development) Act, official marketing, sales, and bookings will commence only after the registration certificate and number are granted by the Telangana Real Estate Regulatory Authority."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#070b14] text-slate-100 font-sans">
  <header class="w-full bg-[#070b14] border-b border-slate-800/80 py-4 px-4 sm:px-8 lg:px-12">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <a href="/" class="text-xl font-extrabold text-white">Naani Projects</a>
      <nav class="flex items-center gap-6 text-sm text-slate-300">
        <a href="/" class="hover:text-amber-400">Home</a>
        <a href="/projects" class="hover:text-amber-400">Projects</a>
        <a href="/projects-in-kompally" class="hover:text-amber-400">Kompally</a>
        <a href="/contact-us" class="hover:text-amber-400">Contact</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="py-16 lg:py-20 bg-[#070b14]">
      <div class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
        <span class="inline-block px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest">Pre-Launch Planning • TG RERA Registration Awaited • Kompally, North Hyderabad</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Brigade Kompally – <span class="text-amber-400">2, 3 &amp; 4 BHK Premium High-Rise Residences</span></h1>
        <p class="text-lg text-slate-200">~5.6 Acres • Planned 2, 3 &amp; 4 BHK Residences • Developed by Brigade Enterprises Limited • Est. Project GDV ~₹850 Cr</p>
        <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Premium High-Rise Living in North Hyderabad • NH-44 &amp; ORR Exit 6 Connectivity • Clubhouse &amp; Modern Lifestyle Amenities • Pre-Launch Intelligence &amp; Verified Statutory Updates
        </p>
        <div class="pt-4 flex flex-wrap justify-center gap-4">
          <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Brigade%20Kompally.%20Please%20notify%20me%20when%20official%20RERA%20and%20plans%20are%20released." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">Register for Official Launch Updates</a>
          <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
        </div>
      </div>
    </section>
  </main>
</div>`;

// Static pre-rendered crawlable HTML content for /projects/casagrand-evon-kompally
const CASAGRAND_EVON_PRERENDER_HTML = `<script type="application/ld+json">
[
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": "https://www.naani.in/projects/casagrand-evon-kompally#breadcrumb",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.naani.in/" },
      { "@type": "ListItem", "position": 2, "name": "Projects", "item": "https://www.naani.in/projects" },
      { "@type": "ListItem", "position": 3, "name": "Kompally", "item": "https://www.naani.in/projects-in-kompally" },
      { "@type": "ListItem", "position": 4, "name": "Casagrand Evon", "item": "https://www.naani.in/projects/casagrand-evon-kompally" }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "ApartmentComplex",
    "@id": "https://www.naani.in/projects/casagrand-evon-kompally#project",
    "name": "Casagrand Evon",
    "url": "https://www.naani.in/projects/casagrand-evon-kompally",
    "description": "Casagrand Evon is a Japanese-inspired luxury residential community in Kompally, North Hyderabad across approximately 6.84 acres. Comprising 579 apartments across 3 towers of 2B+G+11 floors, featuring 3 & 4 BHK residences and a ~34,860 SFT clubhouse. Sanctioned under TG RERA P02200009350.",
    "provider": {
      "@type": "Organization",
      "name": "Casagrand",
      "legalName": "Casagrand Hyderwise Private Limited",
      "url": "https://www.casagrand.co.in"
    },
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Kompally, Hyderabad",
      "addressRegion": "Telangana",
      "postalCode": "500014",
      "addressCountry": "IN"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.naani.in/projects/casagrand-evon-kompally#faq",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "Who is the registered promoter of Casagrand Evon in Kompally?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Casagrand Evon is developed under the Casagrand brand, with Casagrand Hyderwise Private Limited registered as the official promoter entity on the Telangana RERA certificate."
        }
      },
      {
        "@type": "Question",
        "name": "What is the TG RERA registration number and validity?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Casagrand Evon is officially registered under TG RERA Registration Number P02200009350. The RERA certificate completion date is recorded as June 18, 2030."
        }
      },
      {
        "@type": "Question",
        "name": "What is the municipal building approval number?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project has obtained HMDA building permission under Sanction Permit Number 013326/BP/HMDA/2977/MED/2023."
        }
      },
      {
        "@type": "Question",
        "name": "Where is Casagrand Evon located in Kompally?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The development is located in Kompally, Medchal-Malkajgiri District, North Hyderabad, situated near the NH-44 highway corridor with connectivity toward Nehru Outer Ring Road (ORR Exit 6 at Kandlakoya) and Suchitra Circle."
        }
      },
      {
        "@type": "Question",
        "name": "What is the total land extent and apartment count?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project spans approximately 6.84 acres as recorded in regulatory filings, comprising 579 residential apartments across 3 towers of 2 basements, ground floor, and 11 upper floors (2B + G + 11)."
        }
      },
      {
        "@type": "Question",
        "name": "Which apartment configurations and sizes are available?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project offers 3 BHK apartments (2,075 to 2,080 SFT developer-advertised super built-up area) and 4 BHK luxury residences (2,850 SFT developer-advertised super built-up area). Actual unit areas and sanctioned plans must be confirmed with the developer."
        }
      },
      {
        "@type": "Question",
        "name": "What is the scale of the clubhouse?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The project features a dedicated resident clubhouse spanning approximately 34,860 SFT, planned to house indoor sports, fitness, and community recreation facilities."
        }
      },
      {
        "@type": "Question",
        "name": "What is the expected possession timeline?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "The developer's marketing literature cites an indicative target of early 2029 (unconfirmed guarantee), while the statutory TG RERA certificate validity extends through June 18, 2030."
        }
      },
      {
        "@type": "Question",
        "name": "Has official unit pricing been confirmed?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Official unit pricing depends on the selected floor-rise, unit facing, and promotional phase. Naani Projects does not quote historical unconfirmed promotional rates as binding contractual prices; prospective buyers are advised to verify active price sheets directly with the sales desk."
        }
      }
    ]
  }
]
</script>
<div class="min-h-screen bg-[#070b14] text-slate-100">
  <main class="py-12">
    <section class="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 text-center space-y-6">
      <span class="inline-block px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-widest">TG RERA Registered P02200009350 • HMDA Sanctioned • Kompally, North Hyderabad</span>
      <h1 class="text-3xl sm:text-5xl font-extrabold text-white leading-tight">Casagrand Evon – <span class="text-amber-400">Japanese-Themed 3 &amp; 4 BHK Luxury Residences</span></h1>
      <p class="text-lg text-slate-200">6.84 Acres • 579 Units across 3 Towers (2B + G + 11) • ~34,860 SFT Luxury Clubhouse</p>
      <p class="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
        Japanese-Inspired Luxury Gated Community in Kompally • 3 BHK (2,075–2,080 SFT Developer SBA) &amp; 4 BHK (2,850 SFT Developer SBA) • NH-44 &amp; ORR Exit 6 Connectivity • Promoter: Casagrand Hyderwise Private Limited • Statutory Completion: June 18, 2030
      </p>
      <div class="pt-4 flex flex-wrap justify-center gap-4">
        <a href="https://wa.me/919493943946?text=Hi%20Naani%20Projects%2C%20I%20am%20interested%20in%20Casagrand%20Evon%20Kompally.%20Please%20share%20verified%20project%20details." class="bg-amber-500 text-slate-950 font-extrabold px-6 py-3 rounded-xl">WhatsApp Project Details</a>
        <a href="tel:+919493943946" class="border border-amber-500/40 text-amber-400 font-bold px-6 py-3 rounded-xl">Call +91 94939 43946</a>
      </div>
    </section>
  </main>
</div>`;

const ogRoutes: OGRoute[] = [
  // ===== Homepage (Static Pre-render Target) =====
  {
    path: '/',
    title: 'Naani Projects | Premium Real Estate & Apartments in Hyderabad',
    description: 'Explore verified luxury apartments, gated communities, and new residential projects for sale in Hyderabad with Naani Projects.',
    url: `${SITE}/`,
    image: DEFAULT_OG,
    prerenderHtml: generateCategoryPrerenderHtml('/', 'Naani Projects – Real Estate & Apartments in Hyderabad'),
  },

  // ===== About Us (Static Pre-render Target) =====
  {
    path: '/about-us',
    title: 'About Naani Projects | Hyderabad Real Estate Experts',
    description: 'Learn about Naani Projects, a Hyderabad-focused real estate platform helping buyers explore apartments, villas, plots and new residential projects across Hyderabad.',
    url: `${SITE}/about-us`,
    image: `${SITE}/naani-projects-hyderabad-real-estate-team.webp`,
    prerenderHtml: ABOUT_US_PRERENDER_HTML,
  },

  // ===== Contact Us (Static Pre-render Target) =====
  {
    path: '/contact-us',
    title: 'Contact Naani Projects | Hyderabad Real Estate Experts',
    description: 'Contact Naani Projects for apartments, villas, plots and new residential projects in Hyderabad. Get property details, compare projects or request a site visit.',
    url: `${SITE}/contact-us`,
    image: `${SITE}/naani-projects-contact-hyderabad-real-estate.webp`,
    prerenderHtml: CONTACT_US_PRERENDER_HTML,
  },
  {
    path: '/list-your-property',
    title: 'List Your Property in Hyderabad | Naani Projects',
    description: 'List your apartment, villa or property for sale in Hyderabad with Naani Projects. Connect with serious buyers instantly.',
    url: `${SITE}/list-your-property`,
    image: DEFAULT_OG,
    prerenderHtml: generateCategoryPrerenderHtml('/list-your-property', 'List Your Property in Hyderabad'),
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy | Naani Projects Hyderabad',
    description: 'Read the Naani Projects Privacy Policy. Understand how we collect, use, protect, and process your property enquiry details, contact information, and WhatsApp communications.',
    url: `${SITE}/privacy-policy`,
    image: DEFAULT_OG,
    prerenderHtml: generateCategoryPrerenderHtml('/privacy-policy', 'Privacy Policy – Naani Projects'),
  },

  // ===== Location Hubs (Static Pre-render Targets) =====
  {
    path: '/projects-in-kokapet',
    title: 'Projects in Kokapet, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Kokapet, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-kokapet`,
    image: DEFAULT_OG,
    prerenderHtml: KOKAPET_PRERENDER_HTML,
  },
  {
    path: '/projects-in-tellapur',
    title: 'Projects in Tellapur, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Tellapur, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-tellapur`,
    image: DEFAULT_OG,
    prerenderHtml: TELLAPUR_PRERENDER_HTML,
  },
  {
    path: '/projects-in-gachibowli',
    title: 'Projects in Gachibowli, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Gachibowli, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-gachibowli`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('gachibowli', 'Gachibowli'),
  },
  {
    path: '/projects-in-financial-district',
    title: 'Projects in Financial District, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Financial District, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-financial-district`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('financial-district', 'Financial District'),
  },
  {
    path: '/projects-in-bachupally',
    title: 'Projects in Bachupally, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Bachupally, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-bachupally`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('bachupally', 'Bachupally'),
  },
  {
    path: '/projects-in-narsingi',
    title: 'Projects in Narsingi, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Narsingi, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-narsingi`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('narsingi', 'Narsingi'),
  },
  {
    path: '/projects-in-miyapur',
    title: 'Projects in Miyapur, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Miyapur, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-miyapur`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('miyapur', 'Miyapur'),
  },
  {
    path: '/projects-in-kukatpally',
    title: 'Projects in Kukatpally, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Kukatpally, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-kukatpally`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('kukatpally', 'Kukatpally'),
  },
  {
    path: '/projects-in-manikonda',
    title: 'Projects in Manikonda, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Manikonda, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-manikonda`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('manikonda', 'Manikonda'),
  },
  {
    path: '/projects-in-nanakramguda',
    title: 'Projects in Nanakramguda, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Nanakramguda, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-nanakramguda`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('nanakramguda', 'Nanakramguda'),
  },
  {
    path: '/projects-in-hi-tech-city',
    title: 'Projects in HITEC City, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in HITEC City, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-hi-tech-city`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('hi-tech-city', 'HITEC City'),
  },
  {
    path: '/projects-in-neopolis',
    title: 'Projects in Neopolis, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Neopolis, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-neopolis`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('neopolis', 'Neopolis'),
  },
  {
    path: '/projects-in-nizampet',
    title: 'Projects in Nizampet, Hyderabad | Apartments & Homes | Naani Projects',
    description: 'Compare residential projects, apartments, and gated layouts in Nizampet, Hyderabad. View floor plans, location advantages, and project details.',
    url: `${SITE}/projects-in-nizampet`,
    image: DEFAULT_OG,
    prerenderHtml: generateLocationPrerenderHtml('nizampet', 'Nizampet'),
  },

  // ===== SEO Hubs =====
  {
    path: '/hyderabad',
    title: 'Properties & Flats for Sale in Hyderabad | Naani Projects',
    description: 'Explore verified 2 BHK & 3 BHK flats, luxury apartments, and new residential projects for sale in Hyderabad. Compare top locations, prices, and builders with Naani.',
    url: `${SITE}/hyderabad`,
    image: DEFAULT_OG,
    prerenderHtml: generateCategoryPrerenderHtml('/hyderabad', 'Properties & Flats for Sale in Hyderabad'),
  },
  {
    path: '/hyderabad/2-bhk-flats',
    title: '2 BHK Flats for Sale in Hyderabad | Naani Projects',
    description: 'Explore 2 BHK flats and apartments for sale in Hyderabad. Compare verified projects, locations, builders, amenities and floor plans with Naani.',
    url: `${SITE}/hyderabad/2-bhk-flats`,
    image: DEFAULT_OG,
    prerenderHtml: generateCategoryPrerenderHtml('/hyderabad/2-bhk-flats', '2 BHK Flats for Sale in Hyderabad'),
  },
  {
    path: '/hyderabad/3-bhk-flats',
    title: '3 BHK Flats for Sale in Hyderabad | Naani Projects',
    description: 'Explore 3 BHK luxury flats and apartments for sale in Hyderabad. Discover gated communities in Kokapet, Nallagandla, Tellapur & Gachibowli with Naani.',
    url: `${SITE}/hyderabad/3-bhk-flats`,
    image: DEFAULT_OG,
    prerenderHtml: generateCategoryPrerenderHtml('/hyderabad/3-bhk-flats', '3 BHK Flats for Sale in Hyderabad'),
  },

  // ===== Projects hub =====
  {
    path: '/projects',
    title: "Naani's Properties | Premium Real Estate Projects in Hyderabad",
    description: 'Explore curated premium real estate projects in Hyderabad and beyond. Get instant project details on WhatsApp from Naani Projects.',
    url: `${SITE}/projects`,
    image: DEFAULT_OG,
    prerenderHtml: generateCategoryPrerenderHtml('/projects', 'All Hyderabad Real Estate Projects'),
  },

  // ===== Individual project pages =====
  {
    path: '/projects/tridasa-rise',
    title: 'Tridasa Rise Nallagandla | Luxury 3 & 4 BHK Apartments Hyderabad',
    description: 'Tridasa Rise – Premium 3 & 4 BHK apartments in Nallagandla, Hyderabad. 10.38 acres, 7 blocks, 55,000 sq ft clubhouse. IGBC Gold low-density luxury living.',
    url: `${SITE}/projects/tridasa-rise`,
    image: `${SITE}/og-tridasa-rise.jpg`,
  },
  {
    path: '/projects/man-airport-residency-4bhk-villas-near-me-tukkuguda-hyderabad',
    title: '4BHK Villas Near Me in Tukkuguda Hyderabad | Man Airport Residency',
    description: 'Looking for 4BHK villas near me? Explore ready-to-occupy luxury villas at Man Airport Residency, Tukkuguda Hyderabad near Airport & ORR.',
    url: `${SITE}/projects/man-airport-residency-4bhk-villas-near-me-tukkuguda-hyderabad`,
    image: `${SITE}/og-man-airport-residency.jpg`,
  },
  {
    path: '/projects/brigade-gateway-neopolis-kokapet-hyderabad',
    title: 'Luxury Apartments in Kokapet Hyderabad | Brigade Gateway Neopolis',
    description: 'Brigade Gateway Neopolis – premium 3, 4, 5 & 6 BHK homes in Kokapet, Hyderabad with world-class amenities, sky-high towers, excellent connectivity.',
    url: `${SITE}/projects/brigade-gateway-neopolis-kokapet-hyderabad`,
    image: `${SITE}/og-brigade-gateway-neopolis.jpg`,
  },
  {
    path: '/projects/the-cascades-neopolis',
    title: 'The Cascades Neopolis Hyderabad | Price, Floor Plans & RERA',
    description: 'Explore The Cascades Neopolis in Kokapet, Hyderabad. View 3 & 4 BHK sizes, prices, floor plans, amenities, RERA details, location and project highlights.',
    url: `${SITE}/projects/the-cascades-neopolis`,
    image: DEFAULT_OG,
  },
  {
    path: '/projects/neo-towers-neopolis-kokapet',
    title: 'Neo Towers Neopolis Kokapet Hyderabad | 3 & 4 BHK Apartments',
    description: 'Explore Neo Towers in Neopolis, Kokapet, Hyderabad. Discover 3 & 4 BHK residences, 57-storey towers, sky amenities, Club Neo, Sky Office, Skydeck and West Hyderabad connectivity.',
    url: `${SITE}/projects/neo-towers-neopolis-kokapet`,
    image: DEFAULT_OG,
    prerenderHtml: NEO_TOWERS_PRERENDER_HTML,
  },
  {
    path: '/projects/trump-towers-hyderabad-kokapet',
    title: 'Trump Towers Hyderabad Kokapet | Luxury Branded Residences',
    description: 'Explore Trump Towers Hyderabad in Kokapet\'s Golden Mile. Discover 65-storey twin towers, private elevators, large-format residences, the three-level Trump Club and West Hyderabad connectivity.',
    url: `${SITE}/projects/trump-towers-hyderabad-kokapet`,
    image: `${SITE}/assets/trump-towers/hero.jpg`,
    prerenderHtml: TRUMP_TOWERS_PRERENDER_HTML,
  },
  {
    path: '/projects/trump-towers-hyderabad',
    title: 'Trump Towers Hyderabad Kokapet | Luxury Branded Residences',
    description: 'Explore Trump Towers Hyderabad in Kokapet\'s Golden Mile. Discover 65-storey twin towers, private elevators, large-format residences, the three-level Trump Club and West Hyderabad connectivity.',
    url: `${SITE}/projects/trump-towers-hyderabad-kokapet`,
    image: `${SITE}/assets/trump-towers/hero.jpg`,
    prerenderHtml: TRUMP_TOWERS_PRERENDER_HTML,
  },
  {
    path: '/projects/canny-aravindam',
    title: 'Canny Aravindam, Bowrampet | 2 & 3 BHK Flats',
    description: 'Explore Canny Aravindam in Bowrampet, Hyderabad. View 2 and 3 BHK apartment details, amenities, floor plans and RERA information.',
    url: `${SITE}/projects/canny-aravindam`,
    image: `${SITE}/assets/canny-aravindam/canny-aravindam-elevation.jpg`,
    prerenderHtml: CANNY_ARAVINDAM_PRERENDER_HTML,
  },
  {
    path: '/projects/rise-with-9',
    title: 'Rise With 9 Neopolis Kokapet Hyderabad | Luxury 3 & 4 BHK',
    description: 'Explore Rise With 9 in Neopolis, Kokapet, Hyderabad. Discover its large-format luxury residences, double-height living, sky amenities, clubhouse, connectivity and RERA details.',
    url: `${SITE}/projects/rise-with-9`,
    image: DEFAULT_OG,
  },
  {
    path: '/projects/rise-with-9-neopolis-kokapet',
    title: 'Rise With 9 Neopolis Kokapet Hyderabad | Luxury 3 & 4 BHK',
    description: 'Explore Rise With 9 in Neopolis, Kokapet, Hyderabad. Discover its large-format luxury residences, double-height living, sky amenities, clubhouse, connectivity and RERA details.',
    url: `${SITE}/projects/rise-with-9-neopolis-kokapet`,
    image: DEFAULT_OG,
  },
  {
    path: '/projects/linq-by-raghava',
    title: 'LINQ by Raghava Neopolis Kokapet | Luxury 3 BHK Apartments',
    description: 'Explore LINQ by Raghava in Kokapet, Neopolis, Hyderabad. Discover spacious 3 BHK residences, 5.5 lakh+ sq.ft. amenities, sky experiences, clubhouse facilities and connectivity.',
    url: `${SITE}/projects/linq-by-raghava`,
    image: DEFAULT_OG,
  },
  {
    path: '/projects/linq-by-raghava-neopolis',
    title: 'LINQ by Raghava Neopolis Kokapet | Luxury 3 BHK Apartments',
    description: 'Explore LINQ by Raghava in Kokapet, Neopolis, Hyderabad. Discover spacious 3 BHK residences, 5.5 lakh+ sq.ft. amenities, sky experiences, clubhouse facilities and connectivity.',
    url: `${SITE}/projects/linq-by-raghava-neopolis`,
    image: DEFAULT_OG,
  },
  {
    path: '/projects/prestige-golden-grove-hyderabad',
    title: 'Prestige Golden Grove Hyderabad | Luxury Apartments Near ORR',
    description: 'Prestige Golden Grove Hyderabad – premium 2, 3 & 4 BHK luxury apartments in Tellapur near ORR. 28.7 acres, 10 towers. Starting ₹93.5 Lakhs.',
    url: `${SITE}/projects/prestige-golden-grove-hyderabad`,
    image: `${SITE}/og-prestige-golden-grove.jpg`,
  },
  {
    path: '/projects/jaycon-gateway-tirupati',
    title: 'Jaycon Gateway Tirupati | Premium Suites with Rental Income',
    description: 'Invest in Jaycon Gateway Tirupati premium managed suites near Tirumala. Earn passive rental income with a fully managed property. Book your unit today.',
    url: `${SITE}/projects/jaycon-gateway-tirupati`,
    image: `${SITE}/og-jaycon-gateway-tirupati.jpg`,
  },
  {
    path: '/projects/aspire-spaces-a3-bachupally',
    title: 'Aspire Spaces A3 Bachupally | 2 & 3 BHK Apartments Mallampet Hyderabad',
    description: 'Aspire Spaces A3 – Premium 2 & 3 BHK apartments in Mallampet, Hyderabad. 3.7 acres, 2 towers, top-tier amenities. Click to unlock pricing.',
    url: `${SITE}/projects/aspire-spaces-a3-bachupally`,
    image: `${SITE}/og-aspire-spaces-a3.jpg`,
  },
  {
    path: '/projects/sri-soho-interiors-designers-hyderabad',
    title: 'Sri Soho Interiors | Premium Interior Designers in Hyderabad',
    description: 'Sri Soho Interiors – premium modular kitchens, bedrooms, living, dining, decorative units, kids rooms, office and commercial interiors in Hyderabad.',
    url: `${SITE}/projects/sri-soho-interiors-designers-hyderabad`,
    image: `${SITE}/og-sri-soho-interiors.jpg`,
  },
  {
    path: '/projects/team4-aria-miyapur-luxury-apartments-hyderabad',
    title: 'Team4 Aria Miyapur | Floor Plans & Luxury Apartments Hyderabad',
    description: 'Team4 Aria Miyapur – ultra luxury 3 & 3.5 BHK G+48 apartments in Hyderabad with 3.5 acre courtyard, infinity pool & premium amenities.',
    url: `${SITE}/projects/team4-aria-miyapur-luxury-apartments-hyderabad`,
    image: `${SITE}/og-team4-aria-miyapur.jpg`,
  },
  {
    path: '/projects/rajapushpa-sierra-tellapur-hyderabad',
    title: 'Rajapushpa Sierra Tellapur | Luxury 2 & 3 BHK Apartments in Hyderabad',
    description: 'Rajapushpa Sierra – G+49 luxury 2 & 3 BHK apartments in Tellapur, Hyderabad. 1.5 lakh sft clubhouse near Gachibowli. Starting ₹94 Lakhs. Book site visit.',
    url: `${SITE}/projects/rajapushpa-sierra-tellapur-hyderabad`,
    image: `${SITE}/og-rajapushpa-sierra.jpg`,
  },
  {
    path: '/projects/canny-aravindam',
    title: 'Canny Aravindam Bowrampet | 2 & 3 BHK Luxury Flats Near ORR | Naani Projects',
    description: 'Canny Aravindam by Canny Life Spaces offers 2 & 3 BHK luxury apartments in Bowrampet, Hyderabad near ORR Exit 4A. 3.05 acres, 3 towers (G+9), 360 units, 5-level jaali clubhouse, 60% open spaces. TG RERA P02200007242.',
    url: `${SITE}/projects/canny-aravindam`,
    image: `${SITE}/assets/canny-aravindam/canny-aravindam-elevation.jpg`,
  },
  {
    path: '/projects/candeur-arbora',
    title: 'Candeur Arbora Kukatpally Hyderabad | Luxury 3 BHK Apartments',
    description: 'Candeur Arbora Kukatpally – 20-acre luxury high-rise gated community with 1.35 lakh sq.ft. clubhouse and 4.3-acre central courtyard. Starting ₹1.3 Cr. Book site visit with Naani Projects.',
    url: `${SITE}/projects/candeur-arbora`,
    image: `${SITE}/og-candeur-arbora.jpg`,
    prerenderHtml: CANDEUR_ARBORA_PRERENDER_HTML,
  },
  {
    path: '/projects/aparna-serenity',
    title: 'Aparna Serenity Kompally Hyderabad | Ready to Move 2, 3 & 4 BHK Flats',
    description: 'Aparna Serenity in Kompally, Hyderabad by Aparna Constructions. 22.45-acre luxury township with 80% open space, zero common walls, dual clubhouses & ready-to-move homes. Get price sheet & resale list.',
    url: `${SITE}/projects/aparna-serenity`,
    image: `${SITE}/og-aparna-serenity.jpg`,
    prerenderHtml: APARNA_SERENITY_PRERENDER_HTML,
  },
  {
    path: '/projects/cybercity-stone-ridge',
    title: 'Cybercity Stone Ridge Moosapet Hyderabad | Luxury 2, 3 & 4 BHK Apartments',
    description: 'Cybercity Stone Ridge on Green Hills Road, Moosapet, near HITEC City, Hyderabad. 12.33 acres, 6 towers (25-27 floors), 66,000 sft clubhouse, 70%+ open spaces by Hafeez Contractor. Get pricing & floor plans.',
    url: `${SITE}/projects/cybercity-stone-ridge`,
    image: `${SITE}/og-cybercity-stone-ridge.jpg`,
    prerenderHtml: CYBERCITY_STONE_RIDGE_PRERENDER_HTML,
  },
  {
    path: '/projects/vasavi-atlantis',
    title: 'Vasavi Atlantis Narsingi Hyderabad | Luxury 2, 3, 3.5 & 4 BHK High-Rise Apartments',
    description: 'Vasavi Atlantis in Narsingi, Hyderabad, off ORR near Financial District. 12.3 acres, 8 towers (40-45 floors), twin clubhouses, 70% open green space, RERA P02400003398. Get pricing & floor plans.',
    url: `${SITE}/projects/vasavi-atlantis`,
    image: `${SITE}/og-vasavi-atlantis.jpg`,
    prerenderHtml: VASAVI_ATLANTIS_PRERENDER_HTML,
  },
  {
    path: '/projects/pavani-starlit-miyapur',
    title: 'Pavani Starlit Miyapur | 2, 2.5 & 3 BHK Flats in Hyderabad',
    description: 'Explore Pavani Starlit Miyapur, Hyderabad. Discover spacious 2, 2.5 & 3 BHK apartments, project details, amenities, location and floor plans.',
    url: `${SITE}/projects/pavani-starlit-miyapur`,
    image: `${SITE}/og-pavani-starlit.jpg`,
    prerenderHtml: PAVANI_STARLIT_PRERENDER_HTML,
  },
  {
    path: '/projects/pavani-felicity-nizampet',
    title: 'Pavani Felicity Nizampet | 3 BHK Flats in Hyderabad',
    description: 'Explore Pavani Felicity Nizampet, Hyderabad. Discover spacious 3 BHK apartments, floor plans, clubhouse amenities, location advantages and project details.',
    url: `${SITE}/projects/pavani-felicity-nizampet`,
    image: `${SITE}/og-pavani-felicity.jpg`,
    prerenderHtml: PAVANI_FELICITY_PRERENDER_HTML,
  },
  {
    path: '/projects/pavani-mirai-financial-district',
    title: 'Pavani Mirai Financial District | Ultra Luxury Apartments Hyderabad',
    description: 'Explore Pavani Mirai in Puppalaguda, Hyderabad. Discover exclusive 4 & 5 BHK Sky Residences, Sky Mansions, Sky Pods, clubhouse and luxury amenities.',
    url: `${SITE}/projects/pavani-mirai-financial-district`,
    image: `${SITE}/og-pavani-mirai.jpg`,
    prerenderHtml: PAVANI_MIRAI_PRERENDER_HTML,
  },
  {
    path: '/projects/urbanrise-on-cloud-33-bachupally',
    title: 'Urbanrise On Cloud 33 Bachupally | 3 & 4 BHK Flats Hyderabad',
    description: 'Explore Urbanrise On Cloud 33 Bachupally, Hyderabad. Discover 3 & 4 BHK apartments, Moroccan clubhouse, 70,000 Sft rooftop amenities, master layout and price details.',
    url: `${SITE}/projects/urbanrise-on-cloud-33-bachupally`,
    image: `${SITE}/og-urbanrise-cloud33.jpg`,
    prerenderHtml: URBANRISE_CLOUD33_PRERENDER_HTML,
  },
  {
    path: '/projects/urbanrise-sky-habitat-miyapur',
    title: 'Urbanrise Sky Habitat Miyapur | 3 & 4 BHK Luxury Flats Hyderabad',
    description: 'Explore Urbanrise Sky Habitat in Miyapur, Hyderabad. 42 floors, 500m interconnected rooftop skywalk, 15 sky lounges, 1 Lakh Sft clubhouse, lake-view greens, 3 & 4 BHK floor plans and price details.',
    url: `${SITE}/projects/urbanrise-sky-habitat-miyapur`,
    image: `${SITE}/og-urbanrise-sky-habitat.jpg`,
    prerenderHtml: URBANRISE_SKYHABITAT_PRERENDER_HTML,
  },
  {
    path: '/projects/sunyuga-vantara',
    title: 'Sunyuga Vantara Kompally | 2, 2.5 & 3 BHK Flats in Hyderabad',
    description: 'Explore Sunyuga Vantara in Kompally / Dullapally, Hyderabad by Sunyuga Infra. 6.5 acres, 3 towers, 575 units, 33,000 Sft clubhouse, 2, 2.5 & 3 BHK floor plans and TG RERA P02200009418 details.',
    url: `${SITE}/projects/sunyuga-vantara`,
    image: `${SITE}/og-sunyuga-vantara.jpg`,
    prerenderHtml: SUNYUGA_VANTARA_PRERENDER_HTML,
  },
  ...(PROJECT_PUBLICATION_GATES.brigadeKompally
    ? [{
        path: '/projects/brigade-kompally',
        title: 'Brigade Kompally Hyderabad | 2, 3 & 4 BHK by Brigade',
        description: 'Explore Brigade Kompally in North Hyderabad. Discover its 5.6-acre development, planned configurations, developer details and latest TG RERA status.',
        url: `${SITE}/projects/brigade-kompally`,
        image: DEFAULT_OG,
        prerenderHtml: BRIGADE_KOMPALLY_PRERENDER_HTML,
      }]
    : []),
  ...(PROJECT_PUBLICATION_GATES.casagrandEvon
    ? [{
        path: '/projects/casagrand-evon-kompally',
        title: 'Casagrand Evon Kompally | 3 & 4 BHK Japanese-Themed Luxury Apartments',
        description: 'Explore Casagrand Evon in Kompally, North Hyderabad. 6.84-acre Japanese-themed gated community with 579 luxury 3 & 4 BHK apartments, 34,860 SFT clubhouse. TG RERA P02200009350.',
        url: `${SITE}/projects/casagrand-evon-kompally`,
        image: `${SITE}/og-casagrand-evon.jpg`,
        prerenderHtml: CASAGRAND_EVON_PRERENDER_HTML,
      }]
    : []),
];

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectOGTags(html: string, route: OGRoute): string {
  const t = escapeHtml(route.title);
  const d = escapeHtml(route.description);
  const u = escapeHtml(route.url);
  const img = escapeHtml(route.image);

  // Strip every existing canonical / og:* / twitter:* tag that the static
  // index.html ships with so the per-route values are the only ones present.
  let result = html
    .replace(/\s*<link\s+rel="canonical"[^>]*>/gi, '')
    .replace(/\s*<meta\s+property="og:[^"]+"[^>]*>/gi, '')
    .replace(/\s*<meta\s+name="twitter:[^"]+"[^>]*>/gi, '');

  // Swap the <title> and <meta name="description"> to the per-route values.
  result = result.replace(/<title>[\s\S]*?<\/title>/, `<title>${t}</title>`);
  result = result.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${d}" />`
  );

  const ogType = route.ogType || 'website';
  const articleMetaTags =
    ogType === 'article'
      ? [
          route.publishedTime
            ? `    <meta property="article:published_time" content="${escapeHtml(route.publishedTime)}" />`
            : '',
          route.modifiedTime
            ? `    <meta property="article:modified_time" content="${escapeHtml(route.modifiedTime)}" />`
            : '',
          route.section
            ? `    <meta property="article:section" content="${escapeHtml(route.section)}" />`
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

  const ogTags = `
    <!-- Per-route SEO metadata (Naani Projects) -->
    <link rel="canonical" href="${u}" />
    <meta name="robots" content="index,follow" />
    <meta property="og:title" content="${t}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:url" content="${u}" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:image" content="${img}" />
    <meta property="og:image:secure_url" content="${img}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:site_name" content="Naani Projects" />
    <meta property="og:locale" content="en_IN" />
${articleMetaTags ? `${articleMetaTags}\n` : ''}    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@NaaniProjects" />
    <meta name="twitter:title" content="${t}" />
    <meta name="twitter:description" content="${d}" />
    <meta name="twitter:image" content="${img}" />`;

  result = result.replace('</head>', `${ogTags}\n  </head>`);

  // If static HTML content is provided for pre-rendering, inject it inside <div id="root"></div>
  if (route.prerenderHtml) {
    result = result.replace('<div id="root"></div>', `<div id="root">${route.prerenderHtml}</div>`);
  }

  return result;
}

export function ogPrerender(): Plugin {
  return {
    name: 'og-prerender',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const indexPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) {
        console.warn('[og-prerender] dist/index.html not found, skipping');
        return;
      }
      const indexHtml = fs.readFileSync(indexPath, 'utf-8');

      // Dynamically discover all routes from public/sitemaps/*.xml
      const allRoutesMap = new Map<string, OGRoute>();

      // Helper to format slug to Title Case: "aparna-cyber-heights" -> "Aparna Cyber Heights"
      const formatSlugTitle = (slug: string) =>
        slug
          .replace(/-hyderabad$/, '')
          .replace(/-/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

      // Handcrafted routes take precedence
      for (const r of ogRoutes) {
        let prerenderHtml = r.prerenderHtml;
        if (!prerenderHtml) {
          if (r.path.startsWith('/projects/')) {
            const slug = r.path.replace('/projects/', '');
            prerenderHtml = generateProjectPrerenderHtml(slug, formatSlugTitle(slug));
          } else if (r.path.startsWith('/projects-in-')) {
            const locationSlug = r.path.replace('/projects-in-', '');
            prerenderHtml = generateLocationPrerenderHtml(locationSlug, formatSlugTitle(locationSlug));
          } else if (r.path.endsWith('-projects-hyderabad')) {
            const builderSlug = r.path.replace(/^\//, '').replace('-projects-hyderabad', '');
            prerenderHtml = generateBuilderPrerenderHtml(builderSlug, formatSlugTitle(builderSlug));
          } else if (r.path.startsWith('/hyderabad')) {
            const sub = formatSlugTitle(r.path.replace('/hyderabad/', '').replace('/hyderabad', 'Properties in Hyderabad'));
            prerenderHtml = generateCategoryPrerenderHtml(r.path, sub);
          }
        }
        allRoutesMap.set(r.path, { ...r, prerenderHtml });
      }

      // Pre-render /blog hub and all published articles from scripts/.blog-prerender-cache.json
      const blogCachePath = path.resolve(process.cwd(), 'scripts/.blog-prerender-cache.json');
      const cachedBlogs: any[] = fs.existsSync(blogCachePath)
        ? JSON.parse(fs.readFileSync(blogCachePath, 'utf-8'))
        : [];

      const blogHubHtml = `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
              { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog` },
            ],
          },
          {
            '@type': 'Blog',
            url: `${SITE}/blog`,
            name: 'Naani Projects Blog — Hyderabad Real Estate Insights',
          },
        ],
      })}</script>
      <div class="min-h-screen bg-[#090D16] text-slate-100">
        <main class="max-w-5xl mx-auto px-4 py-16 space-y-6">
          <h1 class="text-4xl font-bold text-white">Hyderabad Real Estate Insights &amp; Guides</h1>
          <p class="text-slate-300">Practical homebuyer checklists, TG RERA verification guides, and corridor insights across Hyderabad.</p>
          <ul class="space-y-4">
            ${cachedBlogs
              .map(
                (a) =>
                  `<li><a href="/blog/${escapeHtml(a.slug)}" class="text-amber-400 font-bold">${escapeHtml(a.title)}</a>${a.excerpt ? `<p class="text-sm text-slate-300">${escapeHtml(a.excerpt)}</p>` : ''}</li>`
              )
              .join('\n')}
          </ul>
        </main>
      </div>`;

      allRoutesMap.set('/blog', {
        path: '/blog',
        title: 'Hyderabad Real Estate Blog & Buyer Guides | Naani Projects',
        description:
          'Explore Hyderabad real estate market insights, RERA checklists, locality guides for Kokapet, Tellapur & Kompally, and expert homebuying tips from Naani Projects.',
        url: `${SITE}/blog`,
        image: DEFAULT_OG,
        ogType: 'website',
        prerenderHtml: blogHubHtml,
      });

      for (const a of cachedBlogs) {
        if (!a?.slug) continue;
        const routePath = `/blog/${a.slug}`;
        const canonical = a.canonical_url || `${SITE}${routePath}`;
        const title = a.seo_title || `${a.title} | Naani Projects`;
        const description =
          a.meta_description ||
          a.excerpt ||
          `Read ${a.title} on Naani Projects — Hyderabad Real Estate Insights.`;
        const image = a.og_image_url || a.featured_image_url || DEFAULT_OG;
        const publishedIso = a.published_at || new Date().toISOString();
        const modifiedIso = a.content_updated_at || publishedIso;
        const categoryName = a.category?.name;
        const categorySlug = a.category?.slug;
        const faqs = (Array.isArray(a.faqs) ? a.faqs : []).filter(
          (f: any) => Boolean((f?.q || f?.question || '').trim() && (f?.a || f?.answer || '').trim())
        );

        const graph: any[] = [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
              { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog` },
              ...(categoryName
                ? [
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: categoryName,
                      item: categorySlug ? `${SITE}/blog?category=${encodeURIComponent(categorySlug)}` : `${SITE}/blog`,
                    },
                    { '@type': 'ListItem', position: 4, name: a.title, item: canonical },
                  ]
                : [{ '@type': 'ListItem', position: 3, name: a.title, item: canonical }]),
            ],
          },
          {
            '@type': 'BlogPosting',
            headline: a.title,
            description,
            image,
            datePublished: publishedIso,
            dateModified: modifiedIso,
            author: { '@type': 'Organization', name: a.author_name || 'Naani Projects', url: SITE },
            publisher: {
              '@type': 'Organization',
              name: 'Naani Projects',
              logo: { '@type': 'ImageObject', url: `${SITE}/naani-projects-logo.png` },
            },
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
            ...(categoryName ? { articleSection: categoryName } : {}),
          },
        ];

        if (faqs.length > 0) {
          graph.push({
            '@type': 'FAQPage',
            mainEntity: faqs.map((f: any) => ({
              '@type': 'Question',
              name: (f.q || f.question || '').trim(),
              acceptedAnswer: { '@type': 'Answer', text: (f.a || f.answer || '').trim() },
            })),
          });
        }

        const safeJsonLd = JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': graph,
        }).replace(/</g, '\\u003c');

        const bodyHtml = renderMarkdownToStaticHtml(a.content_body || '');
        const articlePrerenderHtml = `<script type="application/ld+json">${safeJsonLd}</script>
        <div class="min-h-screen bg-[#090D16] text-slate-100">
          <main class="max-w-4xl mx-auto px-4 py-16 space-y-6">
            <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog">Blog</a> / <span>${escapeHtml(a.title)}</span></nav>
            <article>
              <h1 class="text-4xl font-bold text-white">${escapeHtml(a.title)}</h1>
              ${a.subtitle ? `<p class="text-lg text-slate-300">${escapeHtml(a.subtitle)}</p>` : ''}
              ${a.featured_image_url ? `<img src="${escapeHtml(a.featured_image_url)}" alt="${escapeHtml(a.featured_image_alt || a.title)}" />` : ''}
              <div class="prose-content">${bodyHtml}</div>
            </article>
          </main>
        </div>`;

        allRoutesMap.set(routePath, {
          path: routePath,
          title,
          description,
          url: canonical,
          image,
          ogType: 'article',
          publishedTime: publishedIso,
          modifiedTime: modifiedIso,
          section: categoryName,
          prerenderHtml: articlePrerenderHtml,
        });
      }

      // Parse XML sitemap files in public/sitemaps/
      const sitemapsDir = path.resolve(process.cwd(), 'public/sitemaps');
      if (fs.existsSync(sitemapsDir)) {
        const files = fs.readdirSync(sitemapsDir);
        for (const file of files) {
          if (!file.endsWith('.xml')) continue;
          const xmlContent = fs.readFileSync(path.join(sitemapsDir, file), 'utf-8');
          const matches = xmlContent.matchAll(/<loc>(https:\/\/www\.naani\.in(\/[^<]*))<\/loc>/g);
          for (const match of matches) {
            const fullUrl = match[1];
            const routePath = match[2];
            if (!routePath || routePath === '/' || allRoutesMap.has(routePath)) continue;

            let title = 'Naani Projects | Real Estate Hyderabad';
            let description =
              'Explore verified real estate properties, flats, villas and plots in Hyderabad with Naani Projects.';
            let prerenderHtml: string | undefined;

            if (routePath.startsWith('/projects/')) {
              const slug = routePath.replace('/projects/', '');
              const cleanTitle = formatSlugTitle(slug);
              title = `${cleanTitle} | Residential Project in Hyderabad | Naani Projects`;
              description = `Explore project details for ${cleanTitle} in Hyderabad. Review floor plans, location connectivity, and developer information on Naani Projects.`;
              prerenderHtml = generateProjectPrerenderHtml(slug, cleanTitle);
            } else if (routePath.startsWith('/projects-in-')) {
              const locationSlug = routePath.replace('/projects-in-', '');
              const loc = formatSlugTitle(locationSlug);
              title = `Projects in ${loc}, Hyderabad | Apartments & Homes | Naani Projects`;
              description = `Compare residential projects, apartments, and gated layouts in ${loc}, Hyderabad. View floor plans, location advantages, and project details.`;
              prerenderHtml = generateLocationPrerenderHtml(locationSlug, loc);
            } else if (routePath.endsWith('-projects-hyderabad')) {
              const builderSlug = routePath.replace(/^\//, '').replace('-projects-hyderabad', '');
              const builder = formatSlugTitle(builderSlug);
              title = `${builder} Projects in Hyderabad | Residential Developments | Naani Projects`;
              description = `Explore residential developments by ${builder} in Hyderabad. Compare floor plans, project locations, and available configurations on Naani Projects.`;
              prerenderHtml = generateBuilderPrerenderHtml(builderSlug, builder);
            } else if (routePath.startsWith('/hyderabad/')) {
              const sub = formatSlugTitle(routePath.replace('/hyderabad/', ''));
              title = `${sub} in Hyderabad | Naani Projects`;
              description = `Browse ${sub} in Hyderabad. Compare project locations, floor plans, and developer details with Naani Projects.`;
              prerenderHtml = generateCategoryPrerenderHtml(routePath, sub);
            }

            allRoutesMap.set(routePath, {
              path: routePath,
              title,
              description,
              url: fullUrl,
              image: DEFAULT_OG,
              prerenderHtml,
            });
          }
        }
      }

      // Pre-render static HTML file with route-specific canonical & OG tags for every route
      let count = 0;
      for (const route of allRoutesMap.values()) {
        const html = injectOGTags(indexHtml, route);
        if (route.path === '/') {
          fs.writeFileSync(indexPath, html);
        } else {
          const routeDir = path.join(distDir, route.path.replace(/^\//, ''));
          fs.mkdirSync(routeDir, { recursive: true });
          fs.writeFileSync(path.join(routeDir, 'index.html'), html);
        }
        count++;
      }
      console.log(`[og-prerender] ✅ Successfully pre-rendered ${count} pages with explicit canonical, OG tags & HTML content.`);
    },
  };
}
