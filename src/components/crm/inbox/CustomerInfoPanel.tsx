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
    <div className="flex flex-col h-full bg-slate-900 border-l border-slate-800 w-full sm:w-72 2xl:w-80 shrink-0 overflow-y-auto">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 backdrop-blur shrink-0">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Customer Profile
        </h4>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          title="Close details panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-5">
        {/* Profile Card */}
        <div className="text-center pb-4 border-b border-slate-800">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-emerald-500/20 border border-slate-700 text-slate-200 flex items-center justify-center font-bold text-lg mx-auto mb-3 shadow-inner">
            {initials || <User className="w-8 h-8 text-slate-400" />}
          </div>
          <h3 className="text-base font-bold text-slate-100">{displayName}</h3>
          <div className="flex items-center justify-center gap-2 mt-1">
            <span className="font-mono text-xs text-slate-400">{displayPhone}</span>
            <button
              onClick={copyPhone}
              className="text-slate-500 hover:text-slate-300 p-0.5"
              title="Copy WhatsApp number"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 text-xs font-medium transition-colors"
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
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-amber-500/10 border-amber-500/30 text-amber-300"
            }`}
          >
            <span className="font-semibold text-[11px]">24h Service Window</span>
            <span className="text-[11px] font-mono">
              {windowStatus.isOpen ? windowStatus.formattedRemaining : "Template Only"}
            </span>
          </div>

          {suppressionStatus?.isSuppressed && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-start gap-2 text-[11px]">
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
            <span className="text-xs font-semibold text-slate-300">CRM Lead Status</span>
            {lead ? (
              <Badge
                variant="outline"
                className="text-[10px] px-2 py-0.5 uppercase font-mono border-amber-500/30 text-amber-400 bg-amber-500/10"
              >
                {lead.status.replace(/_/g, " ")}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-[10px] px-2 py-0.5 border-slate-700 text-slate-400 bg-slate-800"
              >
                Unlinked Lead
              </Badge>
            )}
          </div>

          {lead ? (
            <div className="space-y-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 text-xs">
              {lead.looking_for && (
                <div className="flex items-start gap-2.5">
                  <Building className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Project of Interest</span>
                    <span className="text-slate-200 font-medium">{lead.looking_for}</span>
                  </div>
                </div>
              )}

              {lead.budget && (
                <div className="flex items-start gap-2.5">
                  <DollarSign className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Budget</span>
                    <span className="text-slate-200 font-medium">{lead.budget}</span>
                  </div>
                </div>
              )}

              {lead.preferred_location && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Location</span>
                    <span className="text-slate-200 font-medium">{lead.preferred_location}</span>
                  </div>
                </div>
              )}

              {lead.email && (
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Email</span>
                    <span className="text-slate-200 font-mono text-[11px] truncate block">{lead.email}</span>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase">Last Activity</span>
                  <span className="text-slate-300 font-mono text-[11px]">
                    {formatConversationDate(lead.last_contacted_at || conversation.last_message_at)}
                  </span>
                </div>
              </div>

              {/* Pending Follow-Ups & Inline Scheduler */}
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
                    <CalendarClock className="w-3 h-3 text-amber-400" />
                    Pending Follow-Ups ({pendingFollowUps.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFollowUpForm((v) => !v)}
                    className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold"
                  >
                    {showFollowUpForm ? "Cancel" : "+ Schedule"}
                  </button>
                </div>

                {showFollowUpForm && (
                  <form onSubmit={handleQuickScheduleFollowUp} className="space-y-2 bg-slate-900 p-2 rounded border border-slate-800">
                    <Input
                      type="datetime-local"
                      required
                      value={fuDateTime}
                      onChange={(e) => setFuDateTime(e.target.value)}
                      className="h-8 text-[11px] bg-slate-950 border-slate-800 text-slate-100"
                    />
                    <Input
                      value={fuPurpose}
                      onChange={(e) => setFuPurpose(e.target.value)}
                      placeholder="Purpose..."
                      className="h-8 text-[11px] bg-slate-950 border-slate-800 text-slate-100"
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
                  <div
                    key={fu.id}
                    className="p-2 rounded bg-slate-900/90 border border-slate-800 text-[11px]"
                  >
                    <div className="text-slate-200 font-medium truncate">{fu.purpose}</div>
                    <div className="text-[10px] text-amber-300 font-mono mt-0.5">
                      {formatConversationDate(fu.scheduled_at)}
                    </div>
                  </div>
                ))}
              </div>

              {lead.notes && (
                <div className="pt-2 border-t border-slate-800/80">
                  <span className="text-[10px] text-slate-500 block uppercase mb-1">Staff Notes</span>
                  <p className="text-slate-300 whitespace-pre-wrap text-[11px] bg-slate-900 p-2 rounded border border-slate-800">
                    {lead.notes}
                  </p>
                </div>
              )}

              <div className="pt-2">
                <Link
                  to={`/crm/leads?leadId=${encodeURIComponent(lead.id)}&search=${encodeURIComponent(lead.phone || lead.full_name || "")}`}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 text-xs font-semibold transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Open Lead Profile &amp; Timeline
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleQuickCreateAndLinkLead}
              className="bg-slate-950/60 p-4 rounded-xl border border-dashed border-slate-800 space-y-2.5 text-left"
            >
              <p className="text-xs text-slate-400">
                No CRM lead linked to <code className="text-slate-200 font-mono">{conversation.wa_id}</code>.
              </p>
              <Input
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Customer Name"
                className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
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
        <div className="pt-4 border-t border-slate-800 text-xs space-y-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-2">
            Conversation Info
          </span>
          <div className="flex justify-between py-1 border-b border-slate-800/40 text-slate-400 text-[11px]">
            <span>Thread Channel:</span>
            <span className="text-slate-200 capitalize font-medium">{conversation.channel}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/40 text-slate-400 text-[11px]">
            <span>Unread Messages:</span>
            <span className="text-slate-200 font-mono font-medium">{conversation.unread_count}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/40 text-slate-400 text-[11px]">
            <span>First Started:</span>
            <span className="text-slate-200 font-mono text-[10px]">
              {formatConversationDate(conversation.created_at)}
            </span>
          </div>
          <div className="flex justify-between py-1 text-slate-400 text-[11px]">
            <span>Conversation ID:</span>
            <span className="text-slate-400 font-mono text-[9px] truncate max-w-[120px]">
              {conversation.id}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
