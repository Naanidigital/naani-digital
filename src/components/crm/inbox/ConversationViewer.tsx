import React, { useEffect, useRef, useState } from "react";
import type { CrmConversation, CrmMessage } from "@/types/crm";
import { formatPhone, formatMessageTime, getMessageDateDivider } from "@/lib/crmUtils";
import {
  getCustomerServiceWindow,
  formatMetaError,
} from "@/lib/crmWhatsApp";
import {
  Send,
  ArrowLeft,
  Check,
  CheckCheck,
  AlertCircle,
  AlertTriangle,
  Info,
  Clock,
  FileText,
  CheckCircle2,
  RotateCcw,
  ExternalLink,
  ChevronUp,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatWhatsAppHref } from "@/components/crm/leads/leadConstants";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

interface ConversationViewerProps {
  conversation: CrmConversation;
  messages: CrmMessage[];
  isLoadingMessages: boolean;
  hasMoreMessages: boolean;
  onLoadEarlier: () => void;
  onBackMobile: () => void;
  onToggleStatus: (newStatus: "open" | "resolved") => Promise<void>;
  onToggleInfoPanel: () => void;
  showInfoPanel: boolean;
  onSendMessage: (text: string) => Promise<{
    success: boolean;
    error?: string;
    isCooldownBlocked?: boolean;
    waitSecondsRemaining?: number;
  }>;
}

export const ConversationViewer: React.FC<ConversationViewerProps> = ({
  conversation,
  messages,
  isLoadingMessages,
  hasMoreMessages,
  onLoadEarlier,
  onBackMobile,
  onToggleStatus,
  onToggleInfoPanel,
  showInfoPanel,
  onSendMessage,
}) => {
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [retryingMsgId, setRetryingMsgId] = useState<string | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isCooldownBlocked, setIsCooldownBlocked] = useState(false);
  const [sendSuccessNotice, setSendSuccessNotice] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Compute 24-hour WhatsApp customer service window
  const windowStatus = getCustomerServiceWindow(messages);

  // Auto-scroll to bottom on new messages or conversation change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversation.id, messages.length]);

  // Clear composer feedback when switching conversations
  useEffect(() => {
    setComposerError(null);
    setIsCooldownBlocked(false);
    setSendSuccessNotice(null);
  }, [conversation.id]);

  // Handle composer submission
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;

    setComposerError(null);
    setIsCooldownBlocked(false);
    setSendSuccessNotice(null);
    setIsSending(true);

    try {
      const res = await onSendMessage(text);
      if (res.success) {
        setDraft("");
        setSendSuccessNotice("WhatsApp reply delivered to Meta Cloud API");
        setTimeout(() => setSendSuccessNotice(null), 3500);
      } else {
        setIsCooldownBlocked(!!res.isCooldownBlocked);
        setComposerError(res.error || "Failed to dispatch WhatsApp message via Meta Cloud API.");
      }
    } catch (err: unknown) {
      setComposerError(
        err instanceof Error ? err.message : "An unexpected error occurred while sending message."
      );
    } finally {
      setIsSending(false);
    }
  };

  // Handle retry for failed message
  const handleRetryMessage = async (msg: CrmMessage) => {
    if (!msg.content || retryingMsgId || isSending) return;

    setComposerError(null);
    setIsCooldownBlocked(false);
    setRetryingMsgId(msg.id);

    try {
      const res = await onSendMessage(msg.content);
      if (res.success) {
        setSendSuccessNotice("Message successfully retried and accepted by Meta Cloud API.");
        setTimeout(() => setSendSuccessNotice(null), 3500);
      } else {
        setIsCooldownBlocked(!!res.isCooldownBlocked);
        setComposerError(res.error || "Retry failed: Meta Cloud API rejected the message.");
      }
    } catch (err: unknown) {
      setComposerError(
        err instanceof Error ? err.message : "Retry failed due to an unexpected error."
      );
    } finally {
      setRetryingMsgId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Group messages chronologically by day
  const groupedMessages: { dateDivider: string; items: CrmMessage[] }[] = [];
  messages.forEach((msg) => {
    const divider = getMessageDateDivider(msg.created_at);
    const lastGroup = groupedMessages[groupedMessages.length - 1];
    if (lastGroup && lastGroup.dateDivider === divider) {
      lastGroup.items.push(msg);
    } else {
      groupedMessages.push({ dateDivider: divider, items: [msg] });
    }
  });

  return (
    <div className="flex flex-col h-full bg-slate-950 min-w-0">
      {/* 1. Conversation Header */}
      <div className="p-3.5 md:px-4 md:py-3 border-b border-slate-800 bg-slate-900/90 backdrop-blur flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            onClick={onBackMobile}
            className="md:hidden p-1.5 -ml-1 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg shrink-0"
            title="Back to conversation list"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold text-sm shrink-0">
            {(conversation.customer_name || "W")[0].toUpperCase()}
          </div>

          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-bold text-slate-100 truncate">
                {conversation.customer_name || "WhatsApp Customer"}
              </h3>
              <Badge
                variant="outline"
                className={`text-[10px] px-1.5 py-0 uppercase font-mono shrink-0 ${
                  conversation.status === "open"
                    ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10"
                    : "border-slate-700 text-slate-400 bg-slate-800"
                }`}
              >
                {conversation.status}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
              <span className="font-mono truncate">{formatPhone(conversation.wa_id)}</span>
              <span className="hidden 2xl:inline shrink-0">&bull;</span>
              <a
                href={formatWhatsAppHref(conversation.wa_id)}
                target="_blank"
                rel="noopener noreferrer"
                data-lead-gate-skip="true"
                onClick={(e) =>
                  handleDirectWhatsAppAnchorClick(e, conversation.wa_id, null, (reason) =>
                    setComposerError(reason)
                  )
                }
                className="text-emerald-400/80 hover:text-emerald-300 hidden 2xl:inline-flex items-center gap-1 text-[11px] shrink-0"
              >
                Direct WhatsApp
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {conversation.status === "open" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleStatus("resolved")}
              className="text-xs h-8 px-2.5 border-slate-700 hover:bg-slate-800 text-slate-300 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-emerald-400 shrink-0" />
              <span className="hidden 2xl:inline mr-1">Mark</span>Resolved
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleStatus("open")}
              className="text-xs h-8 px-2.5 border-slate-700 hover:bg-slate-800 text-slate-300 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5 text-blue-400 shrink-0" />
              Reopen
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleInfoPanel}
            className={`h-8 w-8 p-0 text-slate-400 hover:text-slate-100 hover:bg-slate-800 shrink-0 ${
              showInfoPanel ? "bg-slate-800 text-slate-100" : ""
            }`}
            title="Toggle customer details"
          >
            <Info className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* 2. Chat Stream / Message Bubbles */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-slate-950/60"
      >
        {/* Load Earlier Messages Button */}
        {hasMoreMessages && (
          <div className="text-center py-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onLoadEarlier}
              disabled={isLoadingMessages}
              className="text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-slate-800"
            >
              <ChevronUp className="w-3.5 h-3.5 mr-1" />
              {isLoadingMessages ? "Loading messages..." : "Load earlier messages"}
            </Button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-slate-500 py-12">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 flex items-center justify-center mb-3">
              <Clock className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-slate-300">No message history yet</p>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              Customer messages received via the WhatsApp webhook will appear here in chronological order.
            </p>
          </div>
        ) : (
          groupedMessages.map((group, groupIdx) => (
            <div key={groupIdx} className="space-y-3">
              {/* Date Header */}
              <div className="flex items-center justify-center my-4">
                <span className="text-[11px] font-medium bg-slate-900/90 text-slate-400 border border-slate-800 px-3 py-1 rounded-full shadow-sm">
                  {group.dateDivider}
                </span>
              </div>

              {/* Message Items */}
              {group.items.map((msg) => {
                const isInbound = msg.direction === "inbound";
                const isFailed = msg.status === "failed";

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isInbound ? "items-start" : "items-end"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-md relative text-sm ${
                        isInbound
                          ? "bg-slate-900 text-slate-100 border border-slate-800 rounded-tl-sm"
                          : isFailed
                          ? "bg-red-950/60 text-slate-100 border border-red-500/40 rounded-tr-sm"
                          : "bg-emerald-950/80 text-emerald-50 border border-emerald-600/30 rounded-tr-sm"
                      }`}
                    >
                      {/* Sender Tag */}
                      <div className="flex items-center justify-between gap-3 text-[10px] mb-1">
                        <span
                          className={`font-semibold tracking-wide ${
                            isInbound
                              ? "text-slate-400"
                              : isFailed
                              ? "text-red-300"
                              : "text-emerald-300"
                          }`}
                        >
                          {isInbound
                            ? conversation.customer_name || "Customer"
                            : "Staff / Agent"}
                        </span>
                        {msg.message_type !== "text" && (
                          <span className="uppercase text-[9px] px-1 py-0.2 rounded bg-slate-800/80 text-slate-400">
                            {msg.message_type}
                          </span>
                        )}
                      </div>

                      {/* Content rendering */}
                      {msg.media_url && msg.message_type === "image" && (
                        <div className="mb-2 rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
                          <img
                            src={msg.media_url}
                            alt="WhatsApp Attachment"
                            className="max-h-60 w-auto object-cover"
                            loading="lazy"
                          />
                        </div>
                      )}

                      {msg.media_url && msg.message_type === "document" && (
                        <a
                          href={msg.media_url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 p-2 rounded-lg bg-slate-950/60 border border-slate-800 mb-2 text-xs text-emerald-400 hover:underline"
                        >
                          <FileText className="w-4 h-4 shrink-0" />
                          <span className="truncate">Download Document</span>
                        </a>
                      )}

                      <p className="whitespace-pre-wrap break-words leading-relaxed text-[13px]">
                        {msg.content}
                      </p>

                      {/* Footer: Timestamp and Status Ticks */}
                      <div className="flex items-center justify-end gap-1.5 mt-1.5 text-[10px] text-slate-400 font-mono">
                        <span>{formatMessageTime(msg.created_at)}</span>

                        {!isInbound && (
                          <span title={`Status: ${msg.status}`}>
                            {msg.status === "read" ? (
                              <CheckCheck className="w-3.5 h-3.5 text-blue-400" />
                            ) : msg.status === "delivered" ? (
                              <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                            ) : msg.status === "sent" ? (
                              <Check className="w-3.5 h-3.5 text-slate-400" />
                            ) : isFailed ? (
                              <span title={formatMetaError(msg.error_message)}>
                                <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                              </span>
                            ) : (
                              <Clock className="w-3 h-3 text-slate-500" />
                            )}
                          </span>
                        )}
                      </div>

                      {/* Outbound Failure & Retry Action */}
                      {isFailed && (
                        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-red-500/20 text-xs">
                          <span className="text-[11px] text-red-300 font-medium">
                            Delivery failed
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={retryingMsgId === msg.id || isSending}
                            onClick={() => handleRetryMessage(msg)}
                            className="h-6 px-2 text-[10px] bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 rounded"
                            title="Retry sending this message to customer"
                          >
                            {retryingMsgId === msg.id ? (
                              <>
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                Retrying...
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3 h-3 mr-1" />
                                Retry
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Detailed Meta Error Breakdown */}
                    {isFailed && msg.error_message && (
                      <div className="text-[10px] text-red-400/90 mt-1 max-w-[85%] md:max-w-[70%] text-right font-mono bg-red-950/40 border border-red-900/40 rounded px-2.5 py-1">
                        {formatMetaError(msg.error_message)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 3. Message Composer & Compliance Area */}
      <div className="p-3 md:p-4 border-t border-slate-800 bg-slate-900/95 backdrop-blur shrink-0">
        {/* Feedback / Success Notice */}
        {sendSuccessNotice && (
          <div className="mb-2 p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-2 shadow-sm animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{sendSuccessNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setSendSuccessNotice(null)}
              className="text-emerald-400 hover:text-emerald-100 font-bold px-1.5 py-0.5 text-xs"
            >
              ✕
            </button>
          </div>
        )}

        {/* Composer Error / Rate Limit Cooldown Notice */}
        {composerError && (
          <div
            className={`mb-2 p-3 rounded-xl ${
              isCooldownBlocked
                ? "bg-amber-950/90 border border-amber-500/50 text-amber-200"
                : "bg-red-950/90 border border-red-500/50 text-red-200"
            } text-xs flex items-start justify-between gap-2 shadow-md animate-in fade-in duration-150`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {isCooldownBlocked ? (
                <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="leading-relaxed break-words">
                <span
                  className={`font-semibold block ${
                    isCooldownBlocked ? "text-amber-300" : "text-red-300"
                  } mb-0.5`}
                >
                  {isCooldownBlocked ? "Recipient Pair Pacing Cooldown" : "Delivery Error"}
                </span>
                <span>{composerError}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setComposerError(null);
                setIsCooldownBlocked(false);
              }}
              className={`${
                isCooldownBlocked
                  ? "text-amber-400 hover:text-amber-100"
                  : "text-red-400 hover:text-red-100"
              } font-bold px-1.5 py-0.5 rounded text-xs shrink-0`}
              title="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}

        {/* 24-Hour WhatsApp Compliance Status */}
        {windowStatus.isOpen ? (
          <div className="flex items-center justify-between text-[11px] mb-2 px-1">
            <div className="flex items-center gap-1.5 text-emerald-400 font-mono text-[11px]">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span>24h Service Window: Active ({windowStatus.formattedRemaining})</span>
            </div>
            <span className="text-[10px] text-slate-500 hidden sm:inline">
              <kbd className="px-1 py-0.5 bg-slate-800 rounded border border-slate-700 text-slate-300">Enter</kbd> to send &bull; <kbd className="px-1 py-0.5 bg-slate-800 rounded border border-slate-700 text-slate-300">Shift+Enter</kbd> for new line
            </span>
          </div>
        ) : (
          <div className="mb-2.5 p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-[11px] leading-relaxed">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-300">
                  24-Hour Customer Window Expired (Meta Policy)
                </span>
                <span className="text-[10px] font-mono text-amber-400/80 bg-amber-950 px-1.5 py-0.5 rounded border border-amber-800/40">
                  Window Closed
                </span>
              </div>
              <p className="text-slate-300 mt-1">
                WhatsApp Cloud API policy restricts free-form text messages once 24 hours pass since the customer's last reply. Pre-approved templates are required to re-engage.
              </p>
              <div className="mt-2 pt-1.5 border-t border-amber-500/20 text-[10px] text-amber-300/90 flex flex-wrap items-center justify-between gap-2">
                <span>Message Templates: None registered in account</span>
                <a
                  href={formatWhatsAppHref(conversation.wa_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-lead-gate-skip="true"
                  onClick={(e) =>
                    handleDirectWhatsAppAnchorClick(e, conversation.wa_id, null, (reason) =>
                      setComposerError(reason)
                    )
                  }
                  className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  Direct WhatsApp Link
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Composer Form */}
        <form onSubmit={handleSendMessage} className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            placeholder={
              windowStatus.isOpen
                ? "Type a WhatsApp reply to customer... (Enter to send, Shift+Enter for new line)"
                : "Type message (Notice: free-form text outside 24h window will be rejected by Meta without approved template)..."
            }
            rows={2}
            className="flex-1 bg-slate-950/80 border-slate-800 focus-visible:ring-emerald-500 text-slate-100 placeholder:text-slate-500 text-xs rounded-xl resize-none py-2 px-3 min-h-[46px] max-h-32 disabled:opacity-60"
          />

          <Button
            type="submit"
            disabled={!draft.trim() || isSending}
            className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold h-11 px-4 rounded-xl shadow-lg shadow-emerald-500/20 disabled:opacity-40 disabled:hover:bg-emerald-600 transition-all shrink-0"
            title="Send WhatsApp message"
          >
            {isSending ? (
              <>
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                <span className="hidden sm:inline">Sending...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4 mr-1.5" />
                <span className="hidden sm:inline">Send</span>
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
};
