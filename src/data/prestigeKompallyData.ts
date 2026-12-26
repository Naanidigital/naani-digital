/**
 * Prestige Kompally — Structured Project Data & Verification Baseline
 * Research & Verification Date: 26 December 2026
 *
 * IMPORTANT:
 * All specifications, pricing, configurations, land area, tower details, and
 * possession timelines below are recorded strictly as preliminary third-party
 * advertised marketing information and are NOT independently verified developer
 * specifications or TG RERA sanctioned filings.
 */

export interface PrestigeKompallyConfigRow {
  configuration: string;
  advertisedSize: string;
  advertisedStartingPrice: string;
  approxEntryRate: string;
}

export interface PrestigeKompallyAmenityCategory {
  category: string;
  items: string[];
}

export interface PrestigeKompallyDistanceRow {
  landmark: string;
  estimate: string;
}

export interface PrestigeKompallyVerificationItem {
  item: string;
  status: string;
  verified: boolean;
}

export const PRESTIGE_KOMPALLY_DISCLAIMER =
  "Project specifications, pricing, configurations, land area, tower details and possession timelines are based on preliminary third-party marketing information and are subject to confirmation by the developer and applicable authorities. RERA registration and statutory approvals must be independently verified before booking.";

export const PRESTIGE_KOMPALLY_PROJECT = {
  slug: "prestige-kompally",
  name: "Prestige Kompally",
  developer: "Prestige Group",
  location: "Kompally–Gundlapochampally, North Hyderabad",
  shortLocation: "Kompally, Hyderabad, Telangana",
  locationCategory: "North Hyderabad (NH-44 Corridor)",
  propertyType: "Residential Apartments",
  projectCategory: "Premium / High-rise Residential",
  projectStatus: "Pre-launch / Development Verification Pending",
  marketingStatus: "Draft / Not Approved for Public Claims",
  reraNumber: "Not independently verified",
  reraStatus: "Verification Pending",
  launchStatus: "Developer launch confirmation pending",
  planningApproval: "Verification Pending",
  developerConfirmation: "Pending (land tie-up noted in Jan 2026 investor call; not separately listed in Q2 FY27 launch pipeline)",
  channelPartnerAuthorisation: "Claimed / verification document required before public marketing approval",
  researchDate: "26 December 2026",
  canonicalUrl: "https://www.naani.in/projects/prestige-kompally",
  seoTitle: "Prestige Kompally Hyderabad – Project Details & Prices",
  metaDescription:
    "Explore Prestige Kompally in North Hyderabad. Check advertised configurations, indicative pricing, location details, and current RERA verification status.",
  officialSources: {
    reraPortal: "https://rera.telangana.gov.in/",
    developerWebsite: "https://www.prestigeconstructions.com/",
    thirdPartyPriceList: "https://www.prestigekomapally.com/price/price-list.html",
  },
  advertisedOverview: {
    landParcel: "Approximately 40 acres (Unverified)",
    proposedTowers: "12 proposed residential towers (Unverified)",
    apartmentCount: "6,000+ advertised apartments (Unverified)",
    openSpace: "Approximately 80% advertised open space (Unverified)",
    clubhouse: "Approximately 2 lakh sq.ft. (Unverified)",
    towerStructure: "2 basements + 3 podiums + 48–50 floors (Unverified)",
    possessionTarget: "December 2030 target (Advertised; not confirmed)",
    highway: "NH-44",
    indicativePriceRange: "₹94.6 lakh – ₹2.49 crore (Third-party indicative base range; unverified)",
  },
};

export const PRESTIGE_KOMPALLY_CONFIGURATIONS: PrestigeKompallyConfigRow[] = [
  {
    configuration: "2 BHK",
    advertisedSize: "1,100–1,250 sq.ft.",
    advertisedStartingPrice: "₹94.6 lakh",
    approxEntryRate: "₹8,600/sq.ft.",
  },
  {
    configuration: "2.5 BHK",
    advertisedSize: "1,300–1,450 sq.ft.",
    advertisedStartingPrice: "₹1.12 crore",
    approxEntryRate: "₹8,615/sq.ft.",
  },
  {
    configuration: "3 BHK",
    advertisedSize: "1,450–2,200 sq.ft.",
    advertisedStartingPrice: "₹1.25 crore",
    approxEntryRate: "₹8,620/sq.ft.",
  },
  {
    configuration: "3.5 BHK",
    advertisedSize: "2,250–2,500 sq.ft.",
    advertisedStartingPrice: "₹1.94 crore",
    approxEntryRate: "₹8,620/sq.ft.",
  },
  {
    configuration: "4 BHK",
    advertisedSize: "2,600–2,900 sq.ft.",
    advertisedStartingPrice: "₹2.48 crore",
    approxEntryRate: "₹8,550/sq.ft.",
  },
];

export const PRESTIGE_KOMPALLY_ADDITIONAL_COSTS: string[] = [
  "Floor-rise charges",
  "Car parking charges",
  "Clubhouse and amenities charges",
  "Corpus and maintenance deposits",
  "GST, where applicable",
  "Registration and stamp duty",
  "Other development and utility charges",
];

export const PRESTIGE_KOMPALLY_AMENITIES: PrestigeKompallyAmenityCategory[] = [
  { category: "Recreation", items: ["Clubhouse (~2 lakh sq.ft. advertised)", "Swimming pool", "Indoor games"] },
  { category: "Fitness", items: ["Gym", "Jogging track", "Yoga deck"] },
  { category: "Sports", items: ["Tennis", "Badminton", "Outdoor sports courts"] },
  { category: "Family", items: ["Children's play area", "Crèche"] },
  { category: "Community", items: ["Multipurpose hall", "Event lawn"] },
  { category: "Wellness", items: ["Spa and relaxation areas"] },
  { category: "Landscaping", items: ["Central gardens", "Walking paths"] },
];

export const PRESTIGE_KOMPALLY_DISTANCES: PrestigeKompallyDistanceRow[] = [
  { landmark: "Suchitra Junction", estimate: "Nearby (estimate)" },
  { landmark: "Bolarum Railway Station", estimate: "4–6 km (estimate)" },
  { landmark: "Secunderabad", estimate: "14–20 km (estimate)" },
  { landmark: "Outer Ring Road (ORR) access", estimate: "Route dependent" },
  { landmark: "HITEC City", estimate: "Approximately 19 km (estimate)" },
  { landmark: "Gachibowli", estimate: "Approximately 20 km (estimate)" },
  { landmark: "Rajiv Gandhi International Airport", estimate: "Approximately 49 km (estimate)" },
];

export const PRESTIGE_KOMPALLY_VERIFICATION_MATRIX: PrestigeKompallyVerificationItem[] = [
  { item: "Prestige land tie-up in Kompally", status: "Confirmed in Jan 2026 investor call transcript", verified: true },
  { item: "40-acre project extent", status: "Advertised; not independently confirmed", verified: false },
  { item: "12 towers / 6,000+ apartments", status: "Advertised; unverified", verified: false },
  { item: "₹94.6 lakh starting base price", status: "Third-party advertised price; official cost sheet pending", verified: false },
  { item: "Proposed 15 Dec 2026 launch milestone", status: "Advertised milestone; developer launch not independently confirmed", verified: false },
  { item: "Telangana RERA registration number", status: "Not independently verified / verification pending", verified: false },
  { item: "December 2030 possession target", status: "Advertised target; unverified", verified: false },
];

export const PRESTIGE_KOMPALLY_REQUIRED_DOCS: string[] = [
  "Official Prestige Group project launch confirmation",
  "Registered development agreement and land parcel details",
  "HMDA / local planning authority approval",
  "Telangana RERA registration certificate",
  "Approved master plan and floor plans",
  "Official unit-wise price list",
  "Channel partner authorisation agreement",
  "Construction updates (once underway)",
];

export const PRESTIGE_KOMPALLY_FAQS = [
  {
    q: "Where is Prestige Kompally located?",
    a: "Prestige Kompally is marketed in the Kompally–Gundlapochampally corridor near NH-44 and Suchitra Junction in North Hyderabad, Telangana.",
  },
  {
    q: "Is Prestige Kompally TG RERA registered?",
    a: "Telangana RERA registration has not been independently verified as of 26 December 2026 (status: Verification Pending). Always check rera.telangana.gov.in directly and review the official RERA certificate before making any booking commitment.",
  },
  {
    q: "What apartment configurations and sizes are advertised for Prestige Kompally?",
    a: "Preliminary third-party marketing websites advertise 2 BHK (1,100–1,250 sq.ft.), 2.5 BHK (1,300–1,450 sq.ft.), 3 BHK (1,450–2,200 sq.ft.), 3.5 BHK (2,250–2,500 sq.ft.), and 4 BHK (2,600–2,900 sq.ft.) configurations. Final unit sizes require confirmation from sanctioned plans.",
  },
  {
    q: "What is the indicative price range advertised for Prestige Kompally?",
    a: "Third-party marketing listings advertise indicative base starting prices from ₹94.6 lakh to ₹2.49 crore (roughly ₹8,550–₹8,620/sq.ft. on minimum advertised areas), excluding floor-rise, car parking, clubhouse charges, corpus/maintenance deposits, GST, and registration/stamp duty. Official developer cost sheets are pending.",
  },
  {
    q: "Are the 40-acre land parcel, 12 towers, and 6,000+ units confirmed by Prestige Group?",
    a: "No. While Prestige Group management noted a land tie-up in Kompally in a January 2026 investor call transcript, the 40-acre extent, 12-tower (2B+3P+48–50 floor) structure, 6,000+ unit count, and December 2030 possession target appear in third-party marketing material and remain pending independent developer and statutory verification.",
  },
  {
    q: "How can I request verified updates or floor plans once released?",
    a: "You can submit an enquiry through Naani Projects on this page, call +91 94939 43946, or message on WhatsApp. Our team shares official brochures, verified TG RERA details, and unit-wise cost sheets only once released and confirmed by the developer.",
  },
];
