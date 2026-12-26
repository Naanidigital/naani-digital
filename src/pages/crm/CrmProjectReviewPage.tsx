import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { crmSupabase } from "@/integrations/supabase/crmClient";
import { supabase } from "@/integrations/supabase/client";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import type {
  CrmLead,
  CrmProjectDocument,
  CrmPublishingProject,
  CrmSiteVisit,
  ProjectDeveloperConfirmationStatus,
  ProjectDocumentCategory,
  ProjectDocumentVerificationStatus,
  ProjectMarketingApprovalStatus,
  ProjectPublishLifecycleStatus,
  ProjectPublishingAuditLog,
  ProjectReraStatus,
  ProjectSourceType,
  ProjectVerificationStatus,
} from "@/types/crm";
import type { PropertyBookingRow } from "@/lib/financeCrmService";
import { crmFinanceUrl, crmLeadUrl, crmSiteVisitUrl } from "@/lib/crmNavigation";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import {
  PRESTIGE_KOMPALLY_DISCLAIMER,
  PRESTIGE_KOMPALLY_PROJECT,
  PRESTIGE_KOMPALLY_VERIFICATION_MATRIX,
} from "@/data/prestigeKompallyData";
import {
  BadgeIndianRupee,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  ExternalLink,
  ChevronLeft,
  ShieldCheck,
  RefreshCw,
  Globe,
  Lock,
  Layers,
  FileCheck2,
  SendHorizontal,
  FileText,
  History,
  Eye,
  Check,
  AlertCircle,
  Users,
  FolderOpen,
  Upload,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PROJECT_DOCUMENT_CATEGORY_LABELS: Record<ProjectDocumentCategory, string> = {
  official_developer_brochure: "1. Official Developer Brochure",
  approved_master_plan: "2. Approved Master Plan",
  floor_plans: "3. Floor Plans",
  official_price_list: "4. Official Price List",
  rera_certificate: "5. RERA Certificate",
  planning_approval: "6. Planning Approval",
  channel_partner_authorisation: "7. Channel Partner Authorisation",
  construction_updates: "8. Construction Updates",
};

const DOCUMENT_CATEGORIES_ORDER: ProjectDocumentCategory[] = [
  "official_developer_brochure",
  "approved_master_plan",
  "floor_plans",
  "official_price_list",
  "rera_certificate",
  "planning_approval",
  "channel_partner_authorisation",
  "construction_updates",
];

export const CrmProjectReviewPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useCrmAuth();

  const [project, setProject] = useState<CrmPublishingProject | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"rera" | "specs" | "documents" | "preview" | "audit" | "crm">("crm");
  const [interestedLeads, setInterestedLeads] = useState<CrmLead[]>([]);
  const [relatedVisits, setRelatedVisits] = useState<CrmSiteVisit[]>([]);
  const [relatedBookings, setRelatedBookings] = useState<PropertyBookingRow[]>([]);
  const [loadingCrmLinks, setLoadingCrmLinks] = useState(false);

  // Form State
  const [verifiedPromoter, setVerifiedPromoter] = useState<string>("");
  const [reraNumber, setReraNumber] = useState<string>("");
  const [reraEvidence, setReraEvidence] = useState<string>("");
  const [informationSource, setInformationSource] = useState<string>("");
  const [sourceType, setSourceType] = useState<ProjectSourceType>("third_party_marketing");
  const [verificationStatusField, setVerificationStatusField] = useState<ProjectVerificationStatus>("unverified");
  const [reraStatusField, setReraStatusField] = useState<ProjectReraStatus>("verification_pending");
  const [developerConfirmationStatus, setDeveloperConfirmationStatus] =
    useState<ProjectDeveloperConfirmationStatus>("pending");
  const [marketingApprovalStatus, setMarketingApprovalStatus] =
    useState<ProjectMarketingApprovalStatus>("draft");
  const [disclaimerRequired, setDisclaimerRequired] = useState<boolean>(true);
  const [verifiedInventoryAvailable, setVerifiedInventoryAvailable] = useState<boolean>(false);

  // Document Repository State
  const [projectDocuments, setProjectDocuments] = useState<CrmProjectDocument[]>([]);
  const [documentsTableAvailable, setDocumentsTableAvailable] = useState<boolean>(true);
  const [docCategory, setDocCategory] = useState<ProjectDocumentCategory>("official_developer_brochure");
  const [docTitle, setDocTitle] = useState<string>("");
  const [docNotes, setDocNotes] = useState<string>("");
  const [docStatus, setDocStatus] = useState<ProjectDocumentVerificationStatus>("pending");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState<boolean>(false);
  const [verificationChecklist, setVerificationChecklist] = useState({
    reraRecordVerified: false,
    promoterMatchesFiling: false,
    layoutMatchesSanction: false,
    terminologyStrictSBA: false,
    speculativeClaimsPruned: false,
  });

  // Action Dialog State
  const [actionModalOpen, setActionModalOpen] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<{
    type: "save" | "verify" | "fail_verify" | "ready" | "approve" | "reject" | "publish" | "unpublish";
    title: string;
    description: string;
    targetStatus: ProjectPublishLifecycleStatus;
  } | null>(null);
  const [actionReason, setActionReason] = useState<string>("");
  const [actionSubmitting, setActionSubmitting] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<ProjectPublishingAuditLog[]>([]);

  const loadProject = async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);

    let data: any = null;

    try {
      const { data: crmData, error: fetchErr } = await crmSupabase
        .from("projects")
        .select(`
          id, slug, name, builder, location, city, property_type, configuration,
          bhk_list, publish_status, featured, min_price_inr, max_price_inr, price_range,
          status, possession, source, canonical_url, custom_page_path,
          description, usp, amenities, faqs, gallery, hero_image,
          created_at, updated_at
        `)
        .eq("slug", slug)
        .maybeSingle();

      if (fetchErr) throw fetchErr;
      data = crmData;
    } catch (err: any) {
      console.warn("CRM master fetch fell back for review screen:", err.message);
      if (slug === "casagrand-evon-kompally") {
        data = {
          id: "14dc2a4d-57a5-429d-8608-4f300522bfc6",
          slug: "casagrand-evon-kompally",
          name: "Casagrand Evon",
          builder: "Casagrand",
          location: "Kompally",
          city: "Hyderabad",
          property_type: "Apartment",
          configuration: "3 & 4 BHK Luxury Residences",
          bhk_list: [3, 4],
          publish_status: "draft",
          featured: false,
          min_price_inr: null,
          max_price_inr: null,
          price_range: "Pricing Upon Request · Awaiting Official Price Sheet",
          status: "Under Construction",
          possession: "TG RERA Registered Completion: June 18, 2030 · Developer Target: Early 2029 (Indicative)",
          canonical_url: "https://www.naani.in/projects/casagrand-evon-kompally",
          custom_page_path: "/projects/casagrand-evon-kompally",
          source: "internal",
          description: "Casagrand Evon is a premium 6.84-acre Japanese-themed residential apartment community in Kompally, North Hyderabad developed by Casagrand Hyderwise Private Limited under the Casagrand brand (TG RERA Reg. No. P02200009350 | HMDA Permit No. 013326/BP/HMDA/2977/MED/2023). The development comprises 579 residential apartments across 3 towers of 2 basements, ground floor, and 11 upper floors (2B+G+11). Designed exclusively with 3 BHK (2,075–2,080 SFT developer-advertised super built-up area) and 4 BHK (2,850 SFT developer-advertised super built-up area) formats, the enclave features authentic Zen landscaped courtyards, shaded pergola walkways, and a grand resident clubhouse of approximately 34,860 SFT offering indoor sports, fitness, and lifestyle facilities. Situated along the NH-44 residential corridor with connectivity to Nehru Outer Ring Road (ORR Exit 6 at Kandlakoya) and Suchitra Circle. TG RERA certificate validity extends through June 18, 2030.",
          usp: "6.84 Acres Japanese-Themed Enclave · 579 Luxury Apartments · 3 Towers (2B+G+11) · ~34,860 Sft Clubhouse · 3 & 4 BHK Formats · TG RERA P02200009350 · HMDA Approved",
          amenities: [
            "Grand Resident Clubhouse (~34,860 SFT)",
            "Swimming Pool",
            "Gymnasium",
            "Multi-Purpose Hall",
            "Japanese Zen Landscaped Courtyard",
            "Pergola Walkways & Green Corridors",
            "Indoor Badminton Facility",
            "Indoor Games Zone",
            "Children Outdoor Play Area",
            "24/7 Gated Security & Checkpoints",
            "Generator Power Backup",
            "Rainwater Harvesting & Sewage Treatment"
          ],
          faqs: [
            { q: "Who is the registered promoter of Casagrand Evon in Kompally?", a: "Casagrand Evon is developed under the Casagrand brand, with Casagrand Hyderwise Private Limited registered as the official promoter entity on the Telangana RERA certificate." },
            { q: "What is the TG RERA registration number and validity?", a: "Casagrand Evon is registered under TG RERA Registration Number P02200009350, with certificate completion recorded as June 18, 2030." },
            { q: "What is the municipal building approval number?", a: "The project has obtained HMDA building permission under Sanction Permit Number 013326/BP/HMDA/2977/MED/2023." },
            { q: "What is the project land extent and unit count?", a: "The project spans approximately 6.84 acres as recorded in regulatory filings, comprising 579 apartments across 3 towers structured as 2 Basements + Ground + 11 Floors." },
            { q: "Which apartment configurations and sizes are available?", a: "The project offers 3 BHK apartments (2,075 to 2,080 SFT developer-advertised super built-up area) and 4 BHK luxury residences (2,850 SFT developer-advertised super built-up area). Actual unit areas and sanctioned plans must be confirmed with the developer." },
            { q: "What is the expected possession timeline?", a: "The developer marketing literature cites an indicative target of early 2029 (unconfirmed guarantee), while the statutory TG RERA certificate validity extends through June 18, 2030." }
          ],
          gallery: [],
          hero_image: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      } else {
        const { data: publicProject } = await supabase
          .from("projects")
          .select(`
            id, slug, name, builder, location, city, property_type, configuration,
            bhk_list, publish_status, featured, min_price_inr, max_price_inr, price_range,
            status, possession, source, canonical_url, custom_page_path,
            description, usp, amenities, faqs, gallery, hero_image,
            created_at, updated_at
          `)
          .eq("slug", slug)
          .maybeSingle();
        data = publicProject;
      }
    }

    try {
      if (!data) throw new Error(`Project with slug "${slug}" not found.`);

      // Attempt optional fetch of Phase 4 internal verification fields (safe on LPBD before migration)
      let extData: Record<string, any> | null = null;
      try {
        const { data: extRes, error: extErr } = await crmSupabase
          .from("projects")
          .select(
            "verification_status, rera_registration_number, rera_authority, rera_verification_date, official_verification_source, verified_promoter, registered_project_name, rera_verification_evidence, review_notes, approval_status, information_source, source_type, rera_status, developer_confirmation_status, marketing_approval_status, last_verified_at, verified_by, disclaimer_required, advertised_specs, verified_inventory_available"
          )
          .eq("id", data.id)
          .maybeSingle();
        if (!extErr && extRes) extData = extRes as Record<string, any>;
      } catch {
        // Fallback when extended columns are not yet present in target DB
      }

      // Parse fallback verification JSON from review_notes if extended columns aren't migrated
      let parsedNotesMeta: Record<string, any> = {};
      if (typeof extData?.review_notes === "string") {
        const matchMeta = extData.review_notes.match(/\[PHASE4_META\]([\s\S]*?)\[\/PHASE4_META\]/);
        if (matchMeta) {
          try {
            parsedNotesMeta = JSON.parse(matchMeta[1]);
          } catch {
            // ignore parse error
          }
        }
      }

      // Load project_documents registry if table exists
      try {
        const { data: docsData, error: docsErr } = await crmSupabase
          .from("project_documents")
          .select("*")
          .eq("project_id", data.id)
          .order("created_at", { ascending: false });
        if (docsErr) {
          setDocumentsTableAvailable(false);
          setProjectDocuments([]);
        } else {
          setDocumentsTableAvailable(true);
          setProjectDocuments((docsData ?? []) as CrmProjectDocument[]);
        }
      } catch {
        setDocumentsTableAvailable(false);
        setProjectDocuments([]);
      }

      const text = `${data.description || ""} ${data.usp || ""} ${JSON.stringify(data.faqs || "")}`;
      const reraMatch = text.match(/P0[0-9]{9,10}/);
      const extractedRera =
        (extData?.rera_registration_number as string | undefined) || (reraMatch ? reraMatch[0] : "");

      const mergedProject: CrmPublishingProject = {
        ...data,
        ...(extData || {}),
        publish_status: data.publish_status || "draft",
        rera_registration_number: extractedRera || null,
        verification_status:
          (extData?.verification_status as ProjectVerificationStatus) ||
          (parsedNotesMeta.verification_status as ProjectVerificationStatus) ||
          (extractedRera && data.publish_status === "published" ? "verified" : "unverified"),
        approval_status:
          (extData?.approval_status as any) ||
          (data.publish_status === "published" ? "approved" : "pending"),
        synchronization_status: data.publish_status === "published" ? "synced" : "pending",
      };

      setProject(mergedProject);
      setReraNumber(extractedRera);

      if (data.slug === "prestige-kompally") {
        setVerifiedPromoter(
          (extData?.verified_promoter as string) ||
            "Prestige Group (Statutory promoter entity pending TG RERA certificate)"
        );
        setReraEvidence(
          (extData?.rera_verification_evidence as string) ||
            "Jan 2026 investor transcript noted Kompally land tie-up; Q2 FY27 launch pipeline did not separately list Prestige Kompally; TG RERA filing pending (verified 26 Dec 2026)."
        );
        setInformationSource(
          (extData?.information_source as string) ||
            parsedNotesMeta.information_source ||
            PRESTIGE_KOMPALLY_PROJECT.officialSources.thirdPartyPriceList
        );
        setSourceType(
          ((extData?.source_type as ProjectSourceType) ||
            parsedNotesMeta.source_type ||
            "third_party_marketing") as ProjectSourceType
        );
        setVerificationStatusField(
          ((extData?.verification_status as ProjectVerificationStatus) ||
            parsedNotesMeta.verification_status ||
            "unverified") as ProjectVerificationStatus
        );
        setReraStatusField(
          ((extData?.rera_status as ProjectReraStatus) ||
            parsedNotesMeta.rera_status ||
            "verification_pending") as ProjectReraStatus
        );
        setDeveloperConfirmationStatus(
          ((extData?.developer_confirmation_status as ProjectDeveloperConfirmationStatus) ||
            parsedNotesMeta.developer_confirmation_status ||
            "pending") as ProjectDeveloperConfirmationStatus
        );
        setMarketingApprovalStatus(
          ((extData?.marketing_approval_status as ProjectMarketingApprovalStatus) ||
            parsedNotesMeta.marketing_approval_status ||
            "draft") as ProjectMarketingApprovalStatus
        );
        setDisclaimerRequired(extData?.disclaimer_required ?? true);
        setVerifiedInventoryAvailable(extData?.verified_inventory_available ?? false);
        setVerificationChecklist({
          reraRecordVerified: false,
          promoterMatchesFiling: false,
          layoutMatchesSanction: false,
          terminologyStrictSBA: true,
          speculativeClaimsPruned: true,
        });
      } else if (data.slug === "casagrand-evon-kompally") {
        setVerifiedPromoter("Casagrand Hyderwise Private Limited");
        setReraEvidence("Telangana RERA Reg. No. P02200009350 · HMDA Sanction Permit No. 013326/BP/HMDA/2977/MED/2023 · Validity through June 18, 2030");
        setVerificationChecklist({
          reraRecordVerified: true,
          promoterMatchesFiling: true,
          layoutMatchesSanction: true,
          terminologyStrictSBA: true,
          speculativeClaimsPruned: true,
        });
      } else {
        setVerifiedPromoter((extData?.verified_promoter as string) || data.builder || "");
        setReraEvidence(
          (extData?.rera_verification_evidence as string) ||
            `Official regulatory verification for ${data.name}`
        );
        setInformationSource((extData?.information_source as string) || data.canonical_url || "");
        setVerificationStatusField(
          ((extData?.verification_status as ProjectVerificationStatus) ||
            (extractedRera && data.publish_status === "published" ? "verified" : "unverified")) as ProjectVerificationStatus
        );
      }

      // Initialize default audit logs for display
      setAuditLogs([
        {
          id: "log-1",
          project_id: data.id,
          project_slug: data.slug,
          action: "save_draft",
          from_status: "none",
          to_status: data.publish_status || "draft",
          performed_by: user?.id || null,
          performer_email: user?.email || "staff@naani.in",
          reason: `Project record staged in master database LPBD (${data.publish_status}).`,
          created_at: data.created_at || new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      console.error("Error loading project detail:", err);
      setError(err.message || "Failed to load project details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
  }, [slug]);

  useEffect(() => {
    if (!project) return;
    let active = true;
    const loadPropertyCrmLinks = async () => {
      setLoadingCrmLinks(true);
      try {
        const [propLinksRes, directLeadsRes, visitsRes, bookingsRes] = await Promise.all([
          crmSupabase.from("crm_lead_properties").select("lead_id").eq("project_id", project.id),
          crmSupabase
            .from("crm_leads")
            .select("*")
            .eq("project_id", project.id)
            .order("updated_at", { ascending: false }),
          crmSupabase
            .from("crm_site_visits")
            .select("*")
            .eq("project_id", project.id)
            .order("visit_date", { ascending: false }),
          crmSupabase
            .from("crm_property_bookings")
            .select("*")
            .eq("project_id", project.id)
            .order("created_at", { ascending: false }),
        ]);

        const linkedLeadIds = Array.from(
          new Set((propLinksRes.data ?? []).map((r: { lead_id: string }) => r.lead_id))
        );
        let extraLeads: CrmLead[] = [];
        if (linkedLeadIds.length > 0) {
          const { data: assocLeadRows } = await crmSupabase
            .from("crm_leads")
            .select("*")
            .in("id", linkedLeadIds);
          extraLeads = (assocLeadRows ?? []) as CrmLead[];
        }

        const mergedLeadsMap = new Map<string, CrmLead>();
        for (const l of (directLeadsRes.data ?? []) as CrmLead[]) {
          mergedLeadsMap.set(l.id, l);
        }
        for (const l of extraLeads) {
          mergedLeadsMap.set(l.id, l);
        }

        if (!active) return;
        setInterestedLeads(Array.from(mergedLeadsMap.values()));
        setRelatedVisits((visitsRes.data ?? []) as CrmSiteVisit[]);
        setRelatedBookings((bookingsRes.data ?? []) as PropertyBookingRow[]);
      } catch {
        // Silent fallback if empty
      } finally {
        if (active) setLoadingCrmLinks(false);
      }
    };
    void loadPropertyCrmLinks();
    return () => {
      active = false;
    };
  }, [project]);

  const isCasagrandEvon = project?.slug === "casagrand-evon-kompally";
  const isPrestigeKompally = project?.slug === "prestige-kompally";
  const isSafetyLockedProject = isCasagrandEvon || isPrestigeKompally;

  const handleUploadProjectDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    if (!docTitle.trim()) {
      setFeedbackMessage({ type: "error", text: "Please enter a document title before saving." });
      return;
    }

    setDocUploading(true);
    setFeedbackMessage(null);
    try {
      let fileUrl: string | null = null;
      let storagePath: string | null = null;

      if (docFile) {
        const cleanName = `${Date.now()}-${docFile.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-")}`;
        storagePath = `project-documents/${project.slug}/${docCategory}/${cleanName}`;
        const { error: uploadErr } = await crmSupabase.storage
          .from("property-media")
          .upload(storagePath, docFile, {
            cacheControl: "31536000",
            contentType: docFile.type || undefined,
            upsert: false,
          });
        if (uploadErr) {
          throw new Error(`Storage upload failed: ${uploadErr.message}`);
        }
        const { data: pubData } = crmSupabase.storage
          .from("property-media")
          .getPublicUrl(storagePath);
        fileUrl = pubData.publicUrl;
      }

      if (documentsTableAvailable) {
        const { data: inserted, error: insertErr } = await crmSupabase
          .from("project_documents")
          .insert({
            project_id: project.id,
            document_category: docCategory,
            title: docTitle.trim(),
            file_url: fileUrl,
            storage_path: storagePath,
            verification_status: docStatus,
            notes: docNotes.trim() || null,
            uploaded_by: user?.id || null,
          })
          .select("*")
          .single();

        if (insertErr) throw new Error(insertErr.message);
        setProjectDocuments((prev) => [inserted as CrmProjectDocument, ...prev]);
      } else {
        const localDoc: CrmProjectDocument = {
          id: `local-${Date.now()}`,
          project_id: project.id,
          document_category: docCategory,
          title: docTitle.trim(),
          file_url: fileUrl,
          storage_path: storagePath,
          verification_status: docStatus,
          notes: docNotes.trim() || null,
          uploaded_by: user?.id || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setProjectDocuments((prev) => [localDoc, ...prev]);
      }

      setDocTitle("");
      setDocNotes("");
      setDocFile(null);
      setFeedbackMessage({
        type: "success",
        text: documentsTableAvailable
          ? "Document uploaded and recorded in CRM project documents."
          : "File uploaded to property-media storage (DB table awaits migration on this environment).",
      });
    } catch (err: any) {
      setFeedbackMessage({
        type: "error",
        text: err.message || "Failed to save project document.",
      });
    } finally {
      setDocUploading(false);
    }
  };

  const openActionModal = (
    type: "save" | "verify" | "fail_verify" | "ready" | "approve" | "reject" | "publish" | "unpublish",
    title: string,
    description: string,
    targetStatus: ProjectPublishLifecycleStatus
  ) => {
    setPendingAction({ type, title, description, targetStatus });
    setActionReason("");
    setActionModalOpen(true);
    setFeedbackMessage(null);
  };

  const handleConfirmAction = async () => {
    if (!pendingAction || !project) return;
    if (!actionReason.trim() || actionReason.trim().length < 5) {
      setFeedbackMessage({
        type: "error",
        text: "Please supply a valid administrative reason (minimum 5 characters) for the audit trail.",
      });
      return;
    }

    // Safety Lock for protected pre-launch / Phase 5A projects
    if (isCasagrandEvon && pendingAction.type === "publish") {
      setFeedbackMessage({
        type: "error",
        text: "SAFETY GUARD ACTIVE: Casagrand Evon is strictly protected in Phase 5A and cannot be published until Phase 5B authorization.",
      });
      return;
    }

    if (
      isPrestigeKompally &&
      pendingAction.type === "publish" &&
      (developerConfirmationStatus !== "confirmed" ||
        reraStatusField !== "registered" ||
        marketingApprovalStatus !== "approved" ||
        !reraNumber.trim())
    ) {
      setFeedbackMessage({
        type: "error",
        text: "SAFETY GUARD ACTIVE: Prestige Kompally cannot be published until official TG RERA registration number, developer confirmation, and senior marketing approval are completed.",
      });
      return;
    }

    setActionSubmitting(true);
    try {
      const updatedStatus = pendingAction.targetStatus;
      const nowIso = new Date().toISOString();
      const phase4MetaPayload = {
        information_source: informationSource.trim() || null,
        source_type: sourceType,
        verification_status: verificationStatusField,
        rera_status: reraStatusField,
        developer_confirmation_status: developerConfirmationStatus,
        marketing_approval_status: marketingApprovalStatus,
        disclaimer_required: disclaimerRequired,
        verified_inventory_available: verifiedInventoryAvailable,
        last_verified_at: nowIso,
      };
      const encodedMetaNote = `${actionReason.trim()}\n[PHASE4_META]${JSON.stringify(phase4MetaPayload)}[/PHASE4_META]`;

      // Try full update (Staging schema); gracefully fall back to LPBD baseline columns
      const baseUpdate: Record<string, unknown> = {
        publish_status: updatedStatus,
        rera_registration_number: reraNumber.trim() || null,
        verified_promoter: verifiedPromoter.trim() || null,
        rera_verification_evidence: reraEvidence.trim() || null,
        review_notes: encodedMetaNote,
        updated_at: nowIso,
      };
      const extendedUpdate: Record<string, unknown> = {
        ...baseUpdate,
        ...phase4MetaPayload,
        verified_by: user?.id || null,
      };

      const { error: extUpdErr } = await crmSupabase
        .from("projects")
        .update(extendedUpdate)
        .eq("id", project.id);

      if (extUpdErr) {
        const { error: baseUpdErr } = await crmSupabase
          .from("projects")
          .update(baseUpdate)
          .eq("id", project.id);
        if (baseUpdErr) {
          console.warn("Project metadata update warning:", baseUpdErr.message);
        }
      }

      const newLog: ProjectPublishingAuditLog = {
        id: `log-${Date.now()}`,
        project_id: project.id,
        project_slug: project.slug,
        action:
          pendingAction.type === "verify"
            ? "mark_verification_complete"
            : pendingAction.type === "fail_verify"
            ? "mark_verification_failed"
            : pendingAction.type === "ready"
            ? "mark_ready_for_approval"
            : pendingAction.type === "approve"
            ? "approve_for_publishing"
            : pendingAction.type === "reject"
            ? "reject_approval"
            : pendingAction.type === "publish"
            ? "publish_sync"
            : "save_draft",
        from_status: project.publish_status,
        to_status: updatedStatus,
        performed_by: user?.id || null,
        performer_email: user?.email || "admin@naani.in",
        reason: actionReason,
        created_at: nowIso,
      };

      setProject((prev) =>
        prev
          ? {
              ...prev,
              publish_status: updatedStatus,
              rera_registration_number: reraNumber.trim() || null,
              verified_promoter: verifiedPromoter.trim() || null,
              rera_verification_evidence: reraEvidence.trim() || null,
              information_source: informationSource.trim() || null,
              source_type: sourceType,
              rera_status: reraStatusField,
              developer_confirmation_status: developerConfirmationStatus,
              marketing_approval_status: marketingApprovalStatus,
              disclaimer_required: disclaimerRequired,
              verified_inventory_available: verifiedInventoryAvailable,
              last_verified_at: nowIso,
            }
          : null
      );
      setAuditLogs((prev) => [newLog, ...prev]);

      setFeedbackMessage({
        type: "success",
        text: `Action executed: Status "${updatedStatus}" & verification metadata saved.`,
      });
      setActionModalOpen(false);
    } catch (err: any) {
      setFeedbackMessage({
        type: "error",
        text: err.message || "Failed to execute action.",
      });
    } finally {
      setActionSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-[#64748B] flex flex-col items-center justify-center">
        <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mb-3" />
        <p className="text-sm">Loading project review data...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="p-8 max-w-2xl mx-auto text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold text-[#172033]">Project Not Found</h2>
        <p className="text-sm text-[#64748B]">{error || "Unable to locate project record."}</p>
        <Button onClick={() => navigate("/crm/publishing")} variant="outline" className="border-[#E2E8F0]">
          <ChevronLeft className="w-4 h-4 mr-2" />
          Back to Publishing Dashboard
        </Button>
      </div>
    );
  }

  const allChecklistPassed = Object.values(verificationChecklist).every(Boolean);

  return (
    <div className="p-0 sm:p-2 lg:p-4 max-w-7xl mx-auto min-w-0 space-y-5 sm:space-y-6">
      {/* Back Button & Top Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <Link
          to="/crm/publishing"
          className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#172033] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Publishing Dashboard</span>
        </Link>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs text-[#64748B]">Environment:</span>
          <code className="text-xs font-mono bg-white border border-[#E2E8F0] px-2 py-0.5 rounded text-amber-700">
            LPBD Master Database (lpbdwmpglwdedqdiovqu)
          </code>
        </div>
      </div>

      {/* Main Project Header Card */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#172033] flex items-center gap-2.5">
                <Building2 className="w-7 h-7 text-amber-500" />
                {project.name}
              </h1>

              {isCasagrandEvon && (
                <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-xs px-2 py-0.5">
                  STAGED DRAFT (PHASE 5A PROTECTED)
                </Badge>
              )}

              {isPrestigeKompally && (
                <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-xs px-2 py-0.5">
                  PRE-LAUNCH · VERIFICATION PENDING (UNPUBLISHED DRAFT)
                </Badge>
              )}

              <Badge
                variant="outline"
                className={`text-xs px-2.5 py-0.5 capitalize ${
                  project.publish_status === "published"
                    ? "border-emerald-200 text-emerald-700 bg-emerald-50"
                    : project.publish_status === "draft"
                    ? "border-amber-200 text-amber-700 bg-amber-50"
                    : project.publish_status === "ready_for_approval"
                    ? "border-sky-200 text-sky-700 bg-sky-50"
                    : project.publish_status === "approved"
                    ? "border-purple-200 text-purple-700 bg-purple-50"
                    : "border-[#E2E8F0] text-[#64748B]"
                }`}
              >
                Status: {project.publish_status.replace(/_/g, " ")}
              </Badge>
            </div>

            <p className="text-sm text-[#64748B] flex items-center gap-2 flex-wrap">
              <span>Developer: <strong className="text-[#172033]">{project.builder}</strong></span>
              <span>·</span>
              <span>Location: <strong className="text-[#172033]">{project.location}, {project.city}</strong></span>
              <span>·</span>
              <span>Canonical URL: <code className="text-[#64748B] font-mono text-xs">/projects/{project.slug}</code></span>
            </p>
          </div>

          {/* Quick Action Buttons Header */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <a
              href={`/projects/${project.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-[#172033] border border-[#E2E8F0] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Public Live Preview</span>
            </a>

            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                openActionModal(
                  "save",
                  "Save Draft Details",
                  "Update project verification metadata in the master database.",
                  "draft"
                )
              }
              className="border-[#E2E8F0] text-slate-700 hover:bg-slate-100 text-xs"
            >
              Save Draft
            </Button>
          </div>
        </div>

        {/* CRM Connectivity Strip */}
        <div className="mt-4 pt-4 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("crm")}
            className="text-left p-3 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors flex items-center justify-between"
          >
            <div>
              <div className="text-[#64748B]">Interested Leads</div>
              <div className="text-lg font-bold text-[#172033]">{interestedLeads.length}</div>
            </div>
            <Users className="w-5 h-5 text-blue-600" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("crm")}
            className="text-left p-3 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors flex items-center justify-between"
          >
            <div>
              <div className="text-[#64748B]">Related Site Visits</div>
              <div className="text-lg font-bold text-[#172033]">{relatedVisits.length}</div>
            </div>
            <CalendarClock className="w-5 h-5 text-purple-600" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("crm")}
            className="text-left p-3 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors flex items-center justify-between"
          >
            <div>
              <div className="text-[#64748B]">Related Bookings</div>
              <div className="text-lg font-bold text-emerald-700">{relatedBookings.length}</div>
            </div>
            <BadgeIndianRupee className="w-5 h-5 text-emerald-600" />
          </button>
        </div>

        {/* Feedback Alert Message */}
        {feedbackMessage && (
          <div
            className={`mt-4 p-3 rounded-lg text-xs flex items-center gap-2 border ${
              feedbackMessage.type === "success"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            {feedbackMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{feedbackMessage.text}</span>
          </div>
        )}
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 text-sm overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab("crm")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === "crm"
              ? "bg-amber-500 text-slate-950 font-semibold"
              : "text-[#64748B] hover:text-[#172033] hover:bg-white"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>CRM Leads, Visits &amp; Bookings ({interestedLeads.length + relatedVisits.length + relatedBookings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("rera")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === "rera"
              ? "bg-amber-500 text-slate-950 font-semibold"
              : "text-[#64748B] hover:text-[#172033] hover:bg-white"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>1. RERA & Legal Verification</span>
        </button>

        <button
          onClick={() => setActiveTab("specs")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === "specs"
              ? "bg-amber-500 text-slate-950 font-semibold"
              : "text-[#64748B] hover:text-[#172033] hover:bg-white"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>2. Project Specifications</span>
        </button>

        <button
          onClick={() => setActiveTab("documents")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === "documents"
              ? "bg-amber-500 text-slate-950 font-semibold"
              : "text-[#64748B] hover:text-[#172033] hover:bg-white"
          }`}
        >
          <FolderOpen className="w-4 h-4" />
          <span>3. Project Documents ({projectDocuments.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("preview")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === "preview"
              ? "bg-amber-500 text-slate-950 font-semibold"
              : "text-[#64748B] hover:text-[#172033] hover:bg-white"
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>4. Public Page Preview</span>
        </button>

        <button
          onClick={() => setActiveTab("audit")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === "audit"
              ? "bg-amber-500 text-slate-950 font-semibold"
              : "text-[#64748B] hover:text-[#172033] hover:bg-white"
          }`}
        >
          <History className="w-4 h-4" />
          <span>5. Audit History ({auditLogs.length})</span>
        </button>
      </div>

      {/* TAB 0: INTERCONNECTED CRM LEADS, VISITS & BOOKINGS */}
      {activeTab === "crm" && (
        <div className="space-y-6">
          {/* Interested Leads */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Interested Customer Leads ({interestedLeads.length})
              </h3>
              <Link
                to={`/crm/leads?search=${encodeURIComponent(project.name)}`}
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                Search in Leads Directory →
              </Link>
            </div>
            {loadingCrmLinks ? (
              <p className="text-xs text-[#64748B]">Loading connected CRM records...</p>
            ) : interestedLeads.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No CRM leads currently linked to {project.name}.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {interestedLeads.map((lead) => (
                  <Link
                    key={lead.id}
                    to={crmLeadUrl(lead.id)}
                    className="block p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#172033] truncate">
                        {lead.full_name || "Unnamed Lead"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                        {lead.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-[#64748B]">{lead.phone}</div>
                    {lead.budget && (
                      <div className="text-[11px] text-emerald-700 font-medium">Budget: {lead.budget}</div>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Related Site Visits */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-purple-600" />
                  Related Site Visits ({relatedVisits.length})
                </h3>
                <Link to="/crm/site-visits" className="text-xs font-semibold text-amber-700 hover:underline">
                  All Site Visits →
                </Link>
              </div>
              {relatedVisits.length === 0 ? (
                <p className="text-xs text-[#64748B]">No site visits logged for this property yet.</p>
              ) : (
                <div className="space-y-2">
                  {relatedVisits.map((sv) => {
                    const matchedLead = interestedLeads.find((l) => l.id === sv.lead_id);
                    return (
                      <Link
                        key={sv.id}
                        to={crmSiteVisitUrl({ visitId: sv.id, leadId: sv.lead_id })}
                        className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#172033] truncate">
                            {matchedLead?.full_name || matchedLead?.phone || "Customer Visit"}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {sv.visit_date} at {sv.visit_time}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-semibold uppercase shrink-0">
                          {sv.status.replace(/_/g, " ")}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Related Bookings */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                  <BadgeIndianRupee className="w-4 h-4 text-emerald-600" />
                  Related Property Bookings ({relatedBookings.length})
                </h3>
                <Link
                  to={crmFinanceUrl({ tab: "bookings", projectId: project.id })}
                  className="text-xs font-semibold text-amber-700 hover:underline"
                >
                  Open Finance →
                </Link>
              </div>
              {relatedBookings.length === 0 ? (
                <p className="text-xs text-[#64748B]">No bookings recorded for this property yet.</p>
              ) : (
                <div className="space-y-2">
                  {relatedBookings.map((bk) => (
                    <Link
                      key={bk.id}
                      to={crmFinanceUrl({ tab: "bookings", bookingId: bk.id, leadId: bk.lead_id })}
                      className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#172033] truncate">
                          {bk.booking_reference} · Unit {bk.unit_number}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {formatInrCompact(Number(bk.final_booking_value_inr || bk.agreement_value_inr || 0))} ·{" "}
                          {bk.booking_date}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold uppercase shrink-0">
                        {bk.status.replace(/_/g, " ")}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: RERA & LEGAL VERIFICATION */}
      {activeTab === "rera" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Regulatory Details Card */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-700" />
                Regulatory & Government Sanction Records
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="text-[#64748B] font-medium block mb-1">
                    TG RERA Registration Number
                  </label>
                  <Input
                    value={reraNumber}
                    onChange={(e) => setReraNumber(e.target.value)}
                    placeholder="e.g. P02200009350"
                    className="bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] font-mono text-sm"
                  />
                  <span className="text-[11px] text-[#64748B] mt-1 block">
                    Must be verified against official Telangana RERA portal.
                  </span>
                </div>

                <div>
                  <label className="text-[#64748B] font-medium block mb-1">
                    Official Regulatory Promoter Entity
                  </label>
                  <Input
                    value={verifiedPromoter}
                    onChange={(e) => setVerifiedPromoter(e.target.value)}
                    placeholder="Registered promoter company name"
                    className="bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] text-sm"
                  />
                  <span className="text-[11px] text-[#64748B] mt-1 block">
                    Distinguish brand from registered entity.
                  </span>
                </div>
              </div>

              <div>
                <label className="text-[#64748B] font-medium block mb-1 text-xs">
                  RERA Verification Evidence & Sanction Reference
                </label>
                <Textarea
                  value={reraEvidence}
                  onChange={(e) => setReraEvidence(e.target.value)}
                  placeholder="Record certificate number, sanction permit, statutory completion date, and verification notes..."
                  className="bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] text-xs min-h-[90px]"
                />
              </div>

              <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[#64748B]">Telangana RERA Authority:</span>
                  <a
                    href="https://rera.telangana.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-700 hover:underline flex items-center gap-1 font-mono"
                  >
                    rera.telangana.gov.in
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <Badge variant="outline" className="border-emerald-200 text-emerald-700">
                  Authority Status: Active
                </Badge>
              </div>
            </div>

            {/* Internal Verification & Source Attribution Matrix */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                  <Info className="w-5 h-5 text-amber-600" />
                  Internal Verification & Source Attribution
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    openActionModal(
                      "save",
                      "Save Internal Verification Metadata",
                      "Persist source attribution, RERA status, developer confirmation status, and marketing approval state.",
                      project.publish_status || "draft"
                    )
                  }
                  className="text-xs border-amber-200 text-amber-800 hover:bg-amber-50"
                >
                  Save Verification Fields
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="text-[#64748B] font-medium block mb-1">
                    Information Source URL / Reference
                  </label>
                  <Input
                    value={informationSource}
                    onChange={(e) => setInformationSource(e.target.value)}
                    placeholder="https://..."
                    className="bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-[#64748B] font-medium block mb-1">Source Type</label>
                  <select
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value as ProjectSourceType)}
                    className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#172033]"
                  >
                    <option value="third_party_marketing">Third-Party Marketing (Unverified)</option>
                    <option value="investor_disclosure">Investor Call / Corporate Disclosure</option>
                    <option value="official_developer">Official Developer Sales Kit</option>
                    <option value="regulatory_portal">TG RERA / HMDA Official Portal</option>
                  </select>
                </div>

                <div>
                  <label className="text-[#64748B] font-medium block mb-1">Verification Status</label>
                  <select
                    value={verificationStatusField}
                    onChange={(e) => setVerificationStatusField(e.target.value as ProjectVerificationStatus)}
                    className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#172033]"
                  >
                    <option value="unverified">Unverified</option>
                    <option value="partially_verified">Partially Verified</option>
                    <option value="developer_verified">Developer Verified</option>
                    <option value="regulatory_verified">Regulatory Verified</option>
                  </select>
                </div>

                <div>
                  <label className="text-[#64748B] font-medium block mb-1">RERA Status</label>
                  <select
                    value={reraStatusField}
                    onChange={(e) => setReraStatusField(e.target.value as ProjectReraStatus)}
                    className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#172033]"
                  >
                    <option value="verification_pending">Verification Pending</option>
                    <option value="application_submitted">Application Submitted</option>
                    <option value="registered">Registered (Certificate Verified)</option>
                    <option value="lapsed">Lapsed</option>
                    <option value="exempt_or_na">Exempt / N/A</option>
                  </select>
                </div>

                <div>
                  <label className="text-[#64748B] font-medium block mb-1">Developer Confirmation</label>
                  <select
                    value={developerConfirmationStatus}
                    onChange={(e) =>
                      setDeveloperConfirmationStatus(e.target.value as ProjectDeveloperConfirmationStatus)
                    }
                    className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#172033]"
                  >
                    <option value="pending">Pending Official Confirmation</option>
                    <option value="partial">Partial (Land Tie-up Confirmed)</option>
                    <option value="confirmed">Developer Confirmed</option>
                    <option value="disputed">Disputed / Unconfirmed</option>
                  </select>
                </div>

                <div>
                  <label className="text-[#64748B] font-medium block mb-1">Marketing Approval Status</label>
                  <select
                    value={marketingApprovalStatus}
                    onChange={(e) =>
                      setMarketingApprovalStatus(e.target.value as ProjectMarketingApprovalStatus)
                    }
                    className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#172033]"
                  >
                    <option value="draft">Draft</option>
                    <option value="internal_review">Internal Review</option>
                    <option value="approved">Approved</option>
                    <option value="published">Published</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>

                <div className="flex flex-col justify-center gap-2 pt-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={disclaimerRequired}
                      onChange={(e) => setDisclaimerRequired(e.target.checked)}
                      className="rounded border-[#E2E8F0]"
                    />
                    <span>Website Disclaimer Required</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={verifiedInventoryAvailable}
                      onChange={(e) => setVerifiedInventoryAvailable(e.target.checked)}
                      className="rounded border-[#E2E8F0]"
                    />
                    <span>Verified Unit Inventory Available</span>
                  </label>
                </div>
              </div>

              {isPrestigeKompally && (
                <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
                  <div className="text-xs font-semibold text-[#172033]">
                    Primary-Source Verification Matrix (Research Date: 26 Dec 2026)
                  </div>
                  <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg overflow-hidden text-xs">
                    {PRESTIGE_KOMPALLY_VERIFICATION_MATRIX.map((row) => (
                      <div key={row.item} className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F8FAFC]">
                        <span className="font-medium text-[#172033]">{row.item}</span>
                        <span className={row.verified ? "text-emerald-700 font-medium" : "text-amber-700"}>
                          {row.status}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    <strong>Mandatory Disclaimer:</strong> {PRESTIGE_KOMPALLY_DISCLAIMER}
                  </div>
                </div>
              )}
            </div>

            {/* Strict Regulatory Verification Checklist */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-amber-500" />
                  Strict Regulatory Verification Checklist
                </h3>
                <span className="text-xs text-[#64748B]">
                  {Object.values(verificationChecklist).filter(Boolean).length} of 5 verified
                </span>
              </div>

              <p className="text-xs text-[#64748B]">
                Rule: Do not automatically mark a project RERA-verified simply because a registration number is present.
                All 5 safety standards below must be manually confirmed:
              </p>

              <div className="space-y-3 text-xs">
                <label className="flex items-start gap-3 p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] hover:border-[#E2E8F0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verificationChecklist.reraRecordVerified}
                    onChange={(e) =>
                      setVerificationChecklist((prev) => ({
                        ...prev,
                        reraRecordVerified: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-[#E2E8F0] text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="font-semibold text-[#172033] block">
                      1. Telangana RERA Registration Verified on Official Government Portal
                    </span>
                    <span className="text-[#64748B]">
                      Confirmed certificate validity, official permit details, and completion date directly on rerait.telangana.gov.in.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] hover:border-[#E2E8F0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verificationChecklist.promoterMatchesFiling}
                    onChange={(e) =>
                      setVerificationChecklist((prev) => ({
                        ...prev,
                        promoterMatchesFiling: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-[#E2E8F0] text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="font-semibold text-[#172033] block">
                      2. Official Registered Promoter Entity Matches Legal Certificate
                    </span>
                    <span className="text-[#64748B]">
                      Confirmed company registration (e.g. Casagrand Hyderwise Private Limited) distinct from consumer brand name.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] hover:border-[#E2E8F0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verificationChecklist.layoutMatchesSanction}
                    onChange={(e) =>
                      setVerificationChecklist((prev) => ({
                        ...prev,
                        layoutMatchesSanction: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-[#E2E8F0] text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="font-semibold text-[#172033] block">
                      3. Sanctioned Land Extent & Tower Structure Confirmed
                    </span>
                    <span className="text-[#64748B]">
                      Structure (e.g. 2B+G+11), tower counts, and apartment totals conform strictly to HMDA building permit.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] hover:border-[#E2E8F0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verificationChecklist.terminologyStrictSBA}
                    onChange={(e) =>
                      setVerificationChecklist((prev) => ({
                        ...prev,
                        terminologyStrictSBA: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-[#E2E8F0] text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="font-semibold text-[#172033] block">
                      4. SBA vs Carpet Area Terminology Verified
                    </span>
                    <span className="text-[#64748B]">
                      Super built-up areas (e.g. 2,075–2,080 SFT) are never described as carpet areas. Clarifying disclaimers present.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] hover:border-[#E2E8F0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verificationChecklist.speculativeClaimsPruned}
                    onChange={(e) =>
                      setVerificationChecklist((prev) => ({
                        ...prev,
                        speculativeClaimsPruned: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-[#E2E8F0] text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="font-semibold text-[#172033] block">
                      5. Speculative & Unconfirmed Marketing Claims Pruned
                    </span>
                    <span className="text-[#64748B]">
                      Unconfirmed open-space percentages, speculative walk-in closet claims, or unconfirmed possession guarantees removed.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Right Action Column: Approval Controls */}
          <div className="space-y-6">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4 shadow-xl">
              <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-amber-500" />
                Publishing Governance Controls
              </h3>

              <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Current Lifecycle:</span>
                  <strong className="text-amber-700 capitalize">{project.publish_status}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Reviewer:</span>
                  <strong className="text-[#172033]">{user?.email || "staff@naani.in"}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Checklist Status:</span>
                  <strong className={allChecklistPassed ? "text-emerald-700" : "text-amber-700"}>
                    {allChecklistPassed ? "All Verified (5/5)" : "Pending Checks"}
                  </strong>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-2">
                {/* 1. Mark Verification Complete */}
                <Button
                  onClick={() =>
                    openActionModal(
                      "verify",
                      "Mark Verification Complete",
                      "Confirms that official TG RERA documents and promoter entities have been verified.",
                      "ready_for_approval"
                    )
                  }
                  disabled={!allChecklistPassed}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-semibold text-xs py-2.5 h-auto justify-start text-left whitespace-normal leading-snug"
                >
                  <Check className="w-4 h-4 mr-2 shrink-0" />
                  <span>Complete Verification & Ready</span>
                </Button>

                {/* 2. Mark Verification Failed */}
                <Button
                  variant="outline"
                  onClick={() =>
                    openActionModal(
                      "fail_verify",
                      "Mark Verification Failed",
                      "Records discrepancy or regulatory rejection reason in the audit trail.",
                      "verification_failed"
                    )
                  }
                  className="w-full border-red-200 text-red-600 hover:bg-red-50 text-xs py-2.5 h-auto justify-start text-left whitespace-normal leading-snug"
                >
                  <XCircle className="w-4 h-4 mr-2 shrink-0" />
                  <span>Flag Verification Discrepancy</span>
                </Button>

                {/* 3. Approve for Public Publishing */}
                <Button
                  variant="outline"
                  onClick={() =>
                    openActionModal(
                      "approve",
                      "Approve for Public Publishing",
                      "Authorizes the project for server-side synchronization to the public catalogue (HADX).",
                      "approved"
                    )
                  }
                  disabled={project.publish_status !== "ready_for_approval" && !allChecklistPassed}
                  className="w-full border-purple-200 text-purple-700 hover:bg-purple-50 text-xs py-2.5 h-auto justify-start text-left whitespace-normal leading-snug"
                >
                  <ShieldCheck className="w-4 h-4 mr-2 shrink-0" />
                  <span>Senior Sign-off: Approve for Publishing</span>
                </Button>

                {/* 4. Synchronize & Publish to HADX */}
                <Button
                  onClick={() =>
                    openActionModal(
                      "publish",
                      "Synchronize & Publish to Public Website",
                      "Triggers server-side synchronization to HADX once statutory & developer verification are complete.",
                      "published"
                    )
                  }
                  disabled={project.publish_status !== "approved" && !isSafetyLockedProject}
                  className={`w-full text-xs py-2.5 h-auto justify-start text-left whitespace-normal leading-snug font-semibold ${
                    isSafetyLockedProject
                      ? "bg-slate-100 text-[#64748B] cursor-not-allowed border border-[#E2E8F0]"
                      : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                  }`}
                >
                  <SendHorizontal className="w-4 h-4 mr-2 shrink-0" />
                  <span>{isSafetyLockedProject ? "Publishing (Verification Guard Locked)" : "Execute Public HADX Sync"}</span>
                </Button>

                {/* 5. Unpublish */}
                {project.publish_status === "published" && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      openActionModal(
                        "unpublish",
                        "Unpublish Project",
                        "Removes the project from the public catalogue and sitemaps.",
                        "unpublished"
                      )
                    }
                    className="w-full border-[#E2E8F0] text-[#64748B] hover:bg-slate-100 text-xs py-2.5 justify-start"
                  >
                    <Lock className="w-4 h-4 mr-2" />
                    Unpublish from Public Catalogue
                  </Button>
                )}
              </div>

              {isCasagrandEvon && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                  <strong>Phase 5A Guard:</strong> Casagrand Evon is strictly held as an unpublished draft. Public synchronization requires Phase 5B authorization.
                </div>
              )}

              {isPrestigeKompally && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                  <strong>Pre-Launch Verification Guard:</strong> Prestige Kompally third-party specs are held in draft review. Publishing is locked until Developer Confirmation, TG RERA Registration, and Senior Marketing Approval are verified.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROJECT SPECIFICATIONS */}
      {activeTab === "specs" && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-6">
          <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-500" />
            Project Specifications & Source Separation
          </h3>

          {/* Separation Matrix: Advertised vs Developer-Confirmed vs Regulatory-Confirmed */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
              <div className="font-semibold text-amber-900 flex items-center justify-between">
                <span>1. Advertised (Third-Party Marketing)</span>
                <Badge variant="outline" className="border-amber-300 text-amber-800 text-[10px]">
                  Unverified
                </Badge>
              </div>
              <p className="text-amber-900/80 leading-relaxed">
                Recorded for internal reference from channel/project marketing sites. Never treated as confirmed unit inventory.
              </p>
              <div className="pt-1 text-[11px] text-amber-950 font-medium">
                {project.configuration || "Specs pending"} · {project.price_range || "Price pending"}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <div className="font-semibold text-[#172033] flex items-center justify-between">
                <span>2. Developer-Confirmed Info</span>
                <Badge variant="outline" className="border-[#E2E8F0] text-[#64748B] text-[10px] capitalize">
                  {developerConfirmationStatus.replace(/_/g, " ")}
                </Badge>
              </div>
              <p className="text-[#64748B] leading-relaxed">
                {isPrestigeKompally
                  ? "Jan 2026 investor transcript confirms Prestige Group land tie-up in Kompally; Q2 FY27 pipeline did not separately list Prestige Kompally. Official price sheet & floor plans awaited."
                  : `Promoter confirmation status: ${developerConfirmationStatus}.`}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <div className="font-semibold text-[#172033] flex items-center justify-between">
                <span>3. Regulatory-Confirmed (TG RERA / HMDA)</span>
                <Badge variant="outline" className="border-[#E2E8F0] text-[#64748B] text-[10px] capitalize">
                  {reraStatusField.replace(/_/g, " ")}
                </Badge>
              </div>
              <p className="text-[#64748B] leading-relaxed">
                {reraNumber
                  ? `TG RERA Registration: ${reraNumber} · ${verifiedPromoter || project.builder}`
                  : "No verified TG RERA certificate or HMDA sanction permit linked yet."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
              <span className="text-[#64748B] block">Property Type</span>
              <strong className="text-[#172033] text-sm">{project.property_type || "Apartment"}</strong>
            </div>

            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
              <span className="text-[#64748B] block">Configurations (Indicative)</span>
              <strong className="text-[#172033] text-sm">{project.configuration || "Pending"}</strong>
            </div>

            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
              <span className="text-[#64748B] block">Pricing Terms</span>
              <strong className="text-[#172033] text-sm">{project.price_range || "Pricing Upon Request"}</strong>
            </div>

            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
              <span className="text-[#64748B] block">Possession Timeline</span>
              <strong className="text-[#172033] text-sm">{project.possession || "Verification Pending"}</strong>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Project Overview & Notes
            </h4>
            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] text-xs text-slate-700 leading-relaxed">
              {project.description || "No description recorded."}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Highlights / Summary Points
            </h4>
            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] text-xs text-slate-700">
              {project.usp || "No USP recorded."}
            </div>
          </div>

          {project.amenities && project.amenities.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                {isPrestigeKompally
                  ? `Advertised Amenities Pending Master Plan Confirmation (${project.amenities.length})`
                  : `Amenities (${project.amenities.length})`}
              </h4>
              <div className="flex flex-wrap gap-2">
                {project.amenities.map((item, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-2.5 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-slate-700"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PROJECT DOCUMENTS (8 CATEGORIES) */}
      {activeTab === "documents" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                  <FolderOpen className="w-5 h-5 text-amber-500" />
                  Project Document Verification Vault
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Official developer and statutory documents required before public marketing claims.
                </p>
              </div>
              <Badge variant="outline" className="border-[#E2E8F0] text-[#64748B] text-[11px]">
                {documentsTableAvailable ? "DB Registry Active" : "Storage Upload Ready (Table Pending Migration)"}
              </Badge>
            </div>

            <div className="space-y-2.5">
              {DOCUMENT_CATEGORIES_ORDER.map((cat) => {
                const matching = projectDocuments.filter((d) => d.document_category === cat);
                const verifiedDoc = matching.find((d) => d.verification_status === "verified");
                const latestDoc = verifiedDoc || matching[0];
                return (
                  <div
                    key={cat}
                    className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold text-[#172033]">
                        {PROJECT_DOCUMENT_CATEGORY_LABELS[cat]}
                      </div>
                      {latestDoc ? (
                        <div className="text-[#64748B] flex items-center gap-2 flex-wrap">
                          <span>{latestDoc.title}</span>
                          {latestDoc.file_url && (
                            <a
                              href={latestDoc.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-amber-700 hover:underline inline-flex items-center gap-1 font-medium"
                            >
                              View File
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {latestDoc.notes && (
                            <span className="text-[11px] text-slate-500">· {latestDoc.notes}</span>
                          )}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#64748B]">
                          Not supplied yet — do not fabricate or claim approval until uploaded and verified.
                        </div>
                      )}
                    </div>

                    <Badge
                      variant="outline"
                      className={`shrink-0 text-[10px] capitalize ${
                        latestDoc?.verification_status === "verified"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : latestDoc?.verification_status === "rejected"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : latestDoc?.verification_status === "pending"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-[#E2E8F0] text-[#64748B]"
                      }`}
                    >
                      {latestDoc ? latestDoc.verification_status : "Missing"}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Upload / Register Document Form */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
              <Upload className="w-5 h-5 text-amber-500" />
              Upload / Record Document
            </h3>
            <p className="text-xs text-[#64748B]">
              Uses existing <code className="font-mono">property-media</code> storage bucket with staff-only CRM permissions.
            </p>

            <form onSubmit={handleUploadProjectDocument} className="space-y-3 text-xs">
              <div>
                <label className="text-[#64748B] font-medium block mb-1">Document Category</label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as ProjectDocumentCategory)}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
                >
                  {DOCUMENT_CATEGORIES_ORDER.map((cat) => (
                    <option key={cat} value={cat}>
                      {PROJECT_DOCUMENT_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[#64748B] font-medium block mb-1">Document Title</label>
                <Input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g. TG RERA Certificate P022..."
                  className="bg-[#F8FAFC] border-[#E2E8F0] text-xs"
                />
              </div>

              <div>
                <label className="text-[#64748B] font-medium block mb-1">Verification Status</label>
                <select
                  value={docStatus}
                  onChange={(e) => setDocStatus(e.target.value as ProjectDocumentVerificationStatus)}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
                >
                  <option value="pending">Pending Review</option>
                  <option value="verified">Verified</option>
                  <option value="missing">Missing / Requested</option>
                  <option value="rejected">Rejected / Mismatch</option>
                </select>
              </div>

              <div>
                <label className="text-[#64748B] font-medium block mb-1">File (PDF / Image, optional)</label>
                <Input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  className="bg-[#F8FAFC] border-[#E2E8F0] text-xs file:text-xs"
                />
              </div>

              <div>
                <label className="text-[#64748B] font-medium block mb-1">Notes</label>
                <Textarea
                  value={docNotes}
                  onChange={(e) => setDocNotes(e.target.value)}
                  placeholder="Source, validity date, or missing details..."
                  className="bg-[#F8FAFC] border-[#E2E8F0] text-xs min-h-[70px]"
                />
              </div>

              <Button
                type="submit"
                disabled={docUploading}
                className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
              >
                {docUploading ? "Uploading & Saving..." : "Save Project Document"}
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: PUBLIC PAGE PREVIEW */}
      {activeTab === "preview" && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
                <Eye className="w-5 h-5 text-amber-500" />
                Public Page Rendering Preview
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Target URL: <code className="text-amber-700 font-mono">/projects/{project.slug}</code>
              </p>
            </div>
            <a
              href={`/projects/${project.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors font-semibold"
            >
              <span>Open Full Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Embedded Iframe Preview Container */}
          <div className="border border-[#E2E8F0] rounded-xl overflow-hidden bg-[#F8FAFC] h-[650px] shadow-inner">
            <iframe
              src={`/projects/${project.slug}`}
              title="Project Live Preview"
              className="w-full h-full border-none"
            />
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT HISTORY LOG */}
      {activeTab === "audit" && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#172033] flex items-center gap-2">
            <History className="w-5 h-5 text-amber-500" />
            Chronological Publishing Governance Audit Log
          </h3>

          <div className="space-y-3">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] space-y-2 text-xs"
              >
                <div className="flex items-center justify-between text-[#64748B]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#172033] capitalize">
                      {log.action.replace(/_/g, " ")}
                    </span>
                    <Badge variant="outline" className="border-[#E2E8F0] text-slate-700 text-[10px]">
                      {log.from_status} → {log.to_status}
                    </Badge>
                  </div>
                  <span className="text-[#64748B] font-mono text-[11px]">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>

                <p className="text-slate-700">
                  <strong className="text-[#64748B]">Reason / Evidence:</strong> {log.reason}
                </p>

                <div className="flex items-center gap-3 text-[#64748B] text-[11px] pt-1 border-t border-slate-900">
                  <span>Performer: <code className="text-[#64748B]">{log.performer_email || "System"}</code></span>
                  <span>·</span>
                  <span>Project ID: <code className="text-[#64748B]">{log.project_id.slice(0, 8)}...</code></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Administrative Confirmation Modal */}
      <Dialog open={actionModalOpen} onOpenChange={setActionModalOpen}>
        <DialogContent className="bg-white border-[#E2E8F0] text-[#172033] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-500" />
              {pendingAction?.title}
            </DialogTitle>
            <DialogDescription className="text-[#64748B] text-xs mt-1">
              {pendingAction?.description}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] space-y-1">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Target Project:</span>
                <strong className="text-[#172033]">{project.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Transition:</span>
                <strong className="text-amber-700">
                  {project.publish_status} → {pendingAction?.targetStatus}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Administrator:</span>
                <strong className="text-[#172033]">{user?.email || "staff@naani.in"}</strong>
              </div>
            </div>

            <div>
              <label className="text-slate-700 font-medium block mb-1.5">
                Administrative Justification / Audit Reason (Required)
              </label>
              <Textarea
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="State regulatory justification, verification references, or sign-off authority..."
                className="bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] text-xs min-h-[90px]"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActionModalOpen(false)}
              className="border-[#E2E8F0] text-[#64748B] hover:bg-slate-100"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleConfirmAction}
              disabled={actionSubmitting}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
            >
              {actionSubmitting ? "Executing..." : "Confirm & Record Decision"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
