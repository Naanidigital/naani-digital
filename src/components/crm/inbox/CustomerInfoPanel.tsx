import React, { useState } from "react";
import { Link } from "react-router-dom";
import type { CrmConversation, CrmFollowUp, CrmLead, CrmMessage } from "@/types/crm";
import { formatPhone, formatConversationDate } from "@/lib/crmUtils";
import { getCustomerServiceWindow } from "@/lib/crmWhatsApp";
import { createCrmLead } from "@/lib/crmLeadsService";
import { createFollowUp } from "@/lib/crmFollowUpsService";
import { linkWhatsAppConversationToLead } from "@/lib/crmWhatsAppIntelligenceService";
import { useToast } from "@/hooks/use-toast";
import { formatWhatsAppHref } from "@/components/crm/leads/leadConstants";
import { crmLeadUrl, crmPropertyUrl, crmReminderUrl } from "@/lib/crmNavigation";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import {
  User,
  Mail,
  MapPin,
  Building,
  DollarSign,
  FileText,
  ExternalLink,
  X,
  Copy,
  Check,
  PlusCircle,
  Clock,
  ShieldAlert,
  CalendarClock,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface CustomerInfoPanelProps {
  conversation: CrmConversation;
  lead: CrmLead | null;
  messages?: CrmMessage[];
  suppressionStatus?: { isSuppressed: boolean; reason: string | null };
  leadFollowUps?: CrmFollowUp[];
  onLeadLinkedOrCreated?: (lead: CrmLead, conv: CrmConversation) => void;
  onFollowUpScheduled?: () => void;
  onClose: () => void;
}

export const CustomerInfoPanel: React.FC<CustomerInfoPanelProps> = ({
  conversation,
  lead,
  messages = [],
  suppressionStatus,
  leadFollowUps = [],
  onLeadLinkedOrCreated,
  onFollowUpScheduled,
  onClose,
}) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [creatingLead, setCreatingLead] = useState(false);
  const [quickName, setQuickName] = useState(conversation.customer_name || "");

  // Inline follow-up quick form
  const [showFollowUpForm, setShowFollowUpForm] = useState(false);
  const [fuDateTime, setFuDateTime] = useState("");
  const [fuPurpose, setFuPurpose] = useState("WhatsApp chat follow-up");
  const [savingFu, setSavingFu] = useState(false);

  const windowStatus = getCustomerServiceWindow(messages);

  const copyPhone = () => {
    navigator.clipboard.writeText(conversation.wa_id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleQuickCreateAndLinkLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingLead) return;
    setCreatingLead(true);
    try {
      const created = await createCrmLead({
        full_name: quickName.trim() || conversation.customer_name || "WhatsApp Customer",
        phone: conversation.wa_id,
        source: "whatsapp_inbound",
        status: "contacted",
        notes: "Created & linked directly from CRM WhatsApp Inbox",
      });
      const updatedConv = await linkWhatsAppConversationToLead(conversation.id, created.lead.id);
      toast({
        title: "CRM Lead linked",
        description: `Linked WhatsApp thread to ${created.lead.full_name || created.lead.phone}.`,
      });
      onLeadLinkedOrCreated?.(created.lead, updatedConv);
    } catch (err: unknown) {
      toast({
        title: "Failed linking CRM lead",
        description: err instanceof Error ? err.message : "Could not create or link lead.",
        variant: "destructive",
      });
    } finally {
      setCreatingLead(false);
    }
  };

  const handleQuickScheduleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead || !fuDateTime || savingFu) return;
    setSavingFu(true);
    try {
      await createFollowUp({
        lead_id: lead.id,
        scheduled_at: new Date(fuDateTime).toISOString(),
        follow_up_type: "whatsapp",
        purpose: fuPurpose.trim() || "WhatsApp chat follow-up",
        priority: "medium",
        assigned_to: lead.assigned_to ?? null,
      });
      toast({ title: "Follow-up scheduled" });
      setShowFollowUpForm(false);
      setFuDateTime("");
      onFollowUpScheduled?.();
    } catch (err: unknown) {
      toast({
        title: "Could not schedule follow-up",
        description: err instanceof Error ? err.message : "Error creating follow-up.",
        variant: "destructive",
      });
    } finally {
      setSavingFu(false);
    }
  };

  const displayName = lead?.full_name || conversation.customer_name || "Unknown Customer";
  const displayPhone = formatPhone(conversation.wa_id);
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const pendingFollowUps = leadFollowUps.filter((f) => f.status === "pending").slice(0, 3);

  return (
    <div className="flex flex-col h-full bg-white border-l border-[#E2E8F0] w-full sm:w-72 2xl:w-80 shrink-0 overflow-y-auto">
      {/* Header */}
      <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between bg-white backdrop-blur shrink-0">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Customer Profile
        </h4>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-slate-100"
          title="Close details panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-5">
        {/* Profile Card */}
        <div className="text-center pb-4 border-b border-[#E2E8F0]">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-emerald-500/20 border border-[#E2E8F0] text-[#172033] flex items-center justify-center font-bold text-lg mx-auto mb-3 shadow-inner">
            {initials || <User className="w-8 h-8 text-[#64748B]" />}
          </div>
          <h3 className="text-base font-bold text-[#172033]">{displayName}</h3>
          <div className="flex items-center justify-center gap-2 mt-1">
            <span className="font-mono text-xs text-[#64748B]">{displayPhone}</span>
            <button
              onClick={copyPhone}
              className="text-[#64748B] hover:text-slate-700 p-0.5"
              title="Copy WhatsApp number"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="mt-3 flex items-center justify-center gap-2">
            <a
              href={formatWhatsAppHref(conversation.wa_id, lead?.normalized_phone)}
              target="_blank"
              rel="noopener noreferrer"
              data-lead-gate-skip="true"
              onClick={(e) =>
                handleDirectWhatsAppAnchorClick(e, conversation.wa_id, lead?.normalized_phone, (reason) =>
                  toast({ title: "Cannot open WhatsApp", description: reason, variant: "destructive" })
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 text-xs font-medium transition-colors"
            >
              Open in WhatsApp Web
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* 24-Hour Window & Opt-Out Safeguard Strip */}
        <div className="space-y-2 text-xs">
          <div
            className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
              windowStatus.isOpen
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }`}
          >
            <span className="font-semibold text-[11px]">24h Service Window</span>
            <span className="text-[11px] font-mono">
              {windowStatus.isOpen ? windowStatus.formattedRemaining : "Template Only"}
            </span>
          </div>

          {suppressionStatus?.isSuppressed && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-start gap-2 text-[11px]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Opted Out / Suppressed ({suppressionStatus.reason || "STOP"}). Campaign dispatches blocked.
              </span>
            </div>
          )}
        </div>

        {/* Lead Association Card */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">CRM Lead Status</span>
            {lead ? (
              <Badge
                variant="outline"
                className="text-[10px] px-2 py-0.5 uppercase font-mono border-amber-200 text-amber-700 bg-amber-50"
              >
                {lead.status.replace(/_/g, " ")}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-[10px] px-2 py-0.5 border-[#E2E8F0] text-[#64748B] bg-slate-100"
              >
                Unlinked Lead
              </Badge>
            )}
          </div>

          {lead ? (
            <div className="space-y-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0] text-xs">
              {(lead.project_name || lead.looking_for) && (
                <div className="flex items-start gap-2.5">
                  <Building className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-[10px] text-[#64748B] block uppercase">Project of Interest</span>
                    {lead.project_id || lead.project_name ? (
                      <Link
                        to={crmPropertyUrl({ id: lead.project_id, name: lead.project_name })}
                        className="text-[#172033] font-medium hover:text-amber-700 hover:underline block truncate"
                      >
                        {lead.project_name || lead.looking_for}
                      </Link>
                    ) : (
                      <span className="text-[#172033] font-medium">{lead.looking_for}</span>
                    )}
                  </div>
                </div>
              )}

              {lead.budget && (
                <div className="flex items-start gap-2.5">
                  <DollarSign className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-[#64748B] block uppercase">Budget</span>
                    <span className="text-[#172033] font-medium">{lead.budget}</span>
                  </div>
                </div>
              )}

              {lead.preferred_location && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-[#64748B] block uppercase">Location</span>
                    <span className="text-[#172033] font-medium">{lead.preferred_location}</span>
                  </div>
                </div>
              )}

              {lead.email && (
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-purple-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-[#64748B] block uppercase">Email</span>
                    <span className="text-[#172033] font-mono text-[11px] truncate block">{lead.email}</span>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-[#64748B] block uppercase">Last Activity</span>
                  <span className="text-slate-700 font-mono text-[11px]">
                    {formatConversationDate(lead.last_contacted_at || conversation.last_message_at)}
                  </span>
                </div>
              </div>

              {/* Pending Follow-Ups & Inline Scheduler */}
              <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#64748B] uppercase font-semibold flex items-center gap-1">
                    <CalendarClock className="w-3 h-3 text-amber-700" />
                    Pending Follow-Ups ({pendingFollowUps.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFollowUpForm((v) => !v)}
                    className="text-[10px] text-amber-700 hover:text-amber-800 font-semibold"
                  >
                    {showFollowUpForm ? "Cancel" : "+ Schedule"}
                  </button>
                </div>

                {showFollowUpForm && (
                  <form onSubmit={handleQuickScheduleFollowUp} className="space-y-2 bg-white p-2 rounded border border-[#E2E8F0]">
                    <Input
                      type="datetime-local"
                      required
                      value={fuDateTime}
                      onChange={(e) => setFuDateTime(e.target.value)}
                      className="h-8 text-[11px] bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                    />
                    <Input
                      value={fuPurpose}
                      onChange={(e) => setFuPurpose(e.target.value)}
                      placeholder="Purpose..."
                      className="h-8 text-[11px] bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={savingFu || !fuDateTime}
                      className="w-full h-7 text-[11px] bg-amber-500 text-slate-950 font-semibold"
                    >
                      {savingFu && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                      Save Follow-Up
                    </Button>
                  </form>
                )}

                {pendingFollowUps.map((fu) => (
                  <Link
                    key={fu.id}
                    to={crmReminderUrl({ followUpId: fu.id })}
                    className="block p-2 rounded bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[11px] transition-colors"
                  >
                    <div className="text-[#172033] font-medium truncate">{fu.purpose}</div>
                    <div className="text-[10px] text-amber-800 font-mono mt-0.5">
                      {formatConversationDate(fu.scheduled_at)}
                    </div>
                  </Link>
                ))}
              </div>

              {lead.notes && (
                <div className="pt-2 border-t border-[#E2E8F0]">
                  <span className="text-[10px] text-[#64748B] block uppercase mb-1">Staff Notes</span>
                  <p className="text-slate-700 whitespace-pre-wrap text-[11px] bg-white p-2 rounded border border-[#E2E8F0]">
                    {lead.notes}
                  </p>
                </div>
              )}

              <div className="pt-2">
                <Link
                  to={crmLeadUrl(lead.id, { search: lead.phone || lead.full_name || "" })}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 text-xs font-semibold transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Open Lead Profile &amp; Timeline
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleQuickCreateAndLinkLead}
              className="bg-[#F8FAFC] p-4 rounded-xl border border-dashed border-[#E2E8F0] space-y-2.5 text-left"
            >
              <p className="text-xs text-[#64748B]">
                No CRM lead linked to <code className="text-[#172033] font-mono">{conversation.wa_id}</code>.
              </p>
              <Input
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Customer Name"
                className="h-8 text-xs bg-white border-[#E2E8F0] text-[#172033]"
              />
              <Button
                type="submit"
                size="sm"
                disabled={creatingLead}
                className="w-full h-8 text-xs bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold"
              >
                {creatingLead ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
                )}
                Create &amp; Link Lead Record
              </Button>
            </form>
          )}
        </div>

        {/* Conversation Metadata */}
        <div className="pt-4 border-t border-[#E2E8F0] text-xs space-y-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] block mb-2">
            Conversation Info
          </span>
          <div className="flex justify-between py-1 border-b border-[#E2E8F0] text-[#64748B] text-[11px]">
            <span>Thread Channel:</span>
            <span className="text-[#172033] capitalize font-medium">{conversation.channel}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-[#E2E8F0] text-[#64748B] text-[11px]">
            <span>Unread Messages:</span>
            <span className="text-[#172033] font-mono font-medium">{conversation.unread_count}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-[#E2E8F0] text-[#64748B] text-[11px]">
            <span>First Started:</span>
            <span className="text-[#172033] font-mono text-[10px]">
              {formatConversationDate(conversation.created_at)}
            </span>
          </div>
          <div className="flex justify-between py-1 text-[#64748B] text-[11px]">
            <span>Conversation ID:</span>
            <span className="text-[#64748B] font-mono text-[9px] truncate max-w-[120px]">
              {conversation.id}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
