// ==============================================================================
// Campaign Import Storage & Local State Adapter
// Decouples UI from backend; preserves production database safety while unapplied
// ==============================================================================

import { ImportHistoryRecord, NormalizedContact } from './types';
import { crmSupabase } from '@/integrations/supabase/crmClient';

const STORAGE_KEY_IMPORTS = 'naani_crm_campaign_imports';
const STORAGE_KEY_RECIPIENTS = 'naani_crm_campaign_recipients';
const STORAGE_KEY_SUPPRESSIONS = 'naani_crm_whatsapp_suppressions';

// Initial mock suppression list (for safe testing)
const INITIAL_SUPPRESSIONS = [
  '919000000001',
  '919000000002',
  '919123456789',
];

/**
 * Reads existing CRM leads from the live CRM database for cross-referencing (read-only).
 */
export async function fetchExistingCrmLeadPhones(): Promise<Map<string, string>> {
  const phoneMap = new Map<string, string>();
  try {
    const { data, error } = await crmSupabase
      .from('crm_leads')
      .select('id, phone')
      .limit(1000);

    if (!error && Array.isArray(data)) {
      for (const lead of data) {
        if (lead.phone) {
          const digits = String(lead.phone).replace(/\D/g, '');
          if (digits.length === 10) {
            phoneMap.set(`91${digits}`, lead.id);
          } else if (digits.length >= 10) {
            phoneMap.set(digits, lead.id);
          }
        }
      }
    }
  } catch (err) {
    console.warn('[importStorage] Unable to fetch CRM leads (using empty lead cache):', err);
  }
  return phoneMap;
}

/**
 * Returns the current local suppression set.
 */
export function getSuppressedPhones(): Set<string> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_SUPPRESSIONS);
    if (stored) {
      const arr = JSON.parse(stored);
      return new Set(Array.isArray(arr) ? arr : INITIAL_SUPPRESSIONS);
    }
  } catch {}
  return new Set(INITIAL_SUPPRESSIONS);
}

/**
 * Fetches global WhatsApp suppressions from CRM Postgres merged with local cache.
 */
export async function fetchAllSuppressedPhones(): Promise<Set<string>> {
  const combined = getSuppressedPhones();
  try {
    const { data, error } = await crmSupabase
      .from('crm_whatsapp_suppressions')
      .select('normalized_phone')
      .limit(5000);

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        if (row.normalized_phone) {
          combined.add(String(row.normalized_phone).replace(/\D/g, ''));
        }
      }
    }
  } catch (err) {
    console.warn('[importStorage] Unable to fetch DB suppressions:', err);
  }
  return combined;
}

/**
 * Stores a new suppression number (local testing).
 */
export function addSuppressedPhone(phone: string): void {
  const current = getSuppressedPhones();
  current.add(phone.replace(/\D/g, ''));
  try {
    localStorage.setItem(STORAGE_KEY_SUPPRESSIONS, JSON.stringify(Array.from(current)));
  } catch {}
}

/**
 * Retrieves the audit history of spreadsheet imports.
 */
export function getImportHistory(): ImportHistoryRecord[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_IMPORTS);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return [];
}

/**
 * Saves a new import audit record into history (adhering to crm_campaign_imports contract).
 */
export function saveImportRecord(record: ImportHistoryRecord): void {
  const history = getImportHistory();
  history.unshift(record);
  try {
    localStorage.setItem(STORAGE_KEY_IMPORTS, JSON.stringify(history.slice(0, 50)));
  } catch (e) {
    console.warn('[importStorage] Failed to save import history to localStorage:', e);
  }
}

/**
 * Retrieves currently cached / staged campaign contacts.
 */
export function getStagedContacts(): NormalizedContact[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_RECIPIENTS);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return [];
}

/**
 * Saves contacts to the local staging cache for quick UI hydration.
 */
export function saveStagedContacts(contacts: NormalizedContact[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_RECIPIENTS, JSON.stringify(contacts));
  } catch (e) {
    console.warn('[importStorage] Failed to save contacts to localStorage:', e);
  }
}

function normalizeConsentSource(raw?: string | null): NormalizedContact['consent']['source'] {
  switch (raw) {
    case 'web_form':
    case 'whatsapp_inbound_optin':
    case 'offline_agreement':
    case 'csv_import':
    case 'crm_historical':
    case 'unverified_import':
      return raw;
    default:
      return 'unverified_import';
  }
}

/**
 * Fetches persisted campaign contacts from PostgreSQL (`crm_campaign_contacts`),
 * cross-referencing the live `crm_whatsapp_suppressions` list so opted-out contacts
 * remain excluded across all campaigns and devices.
 */
export async function fetchPersistedCampaignContacts(): Promise<NormalizedContact[]> {
  try {
    const { data: suppData } = await crmSupabase
      .from('crm_whatsapp_suppressions')
      .select('normalized_phone')
      .limit(10000);

    const PAGE_SIZE = 1000;
    const MAX_PAGES = 10;
    const allRows: any[] = [];

    for (let page = 0; page < MAX_PAGES; page++) {
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, error } = await crmSupabase
        .from('crm_campaign_contacts')
        .select('*')
        .order('updated_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to);

      if (error) {
        console.warn('[importStorage] Unable to fetch crm_campaign_contacts:', error.message);
        break;
      }
      if (!Array.isArray(data) || data.length === 0) break;
      allRows.push(...data);
      if (data.length < PAGE_SIZE) break;
    }

    const suppressedSet = new Set<string>(
      Array.isArray(suppData) ? suppData.map((row: any) => String(row.normalized_phone || '')) : []
    );

    return allRows.map((row: any, idx: number): NormalizedContact => {
      const normPhone = String(row.normalized_phone || '');
      const isSuppressed = Boolean(row.is_suppressed || suppressedSet.has(normPhone));
      const rawStatus = row.consent_status as NormalizedContact['consent']['status'];
      const effectiveStatus: NormalizedContact['consent']['status'] = isSuppressed
        ? 'suppressed'
        : rawStatus === 'opted_in' || rawStatus === 'opted_out' || rawStatus === 'suppressed'
          ? rawStatus
          : 'unverified';

      return {
        rowIndex: idx + 1,
        rawPhone: row.formatted_phone || `+${normPhone}`,
        normalizedPhone: normPhone,
        formattedPhone: row.formatted_phone || `+${normPhone}`,
        name: row.full_name || 'Valued Buyer',
        email: row.email || undefined,
        location: row.location || undefined,
        budget: row.budget || undefined,
        propertyInterest: row.property_interest || undefined,
        bhk: row.bhk || undefined,
        leadSource: row.lead_source || 'CRM Contact Pool',
        customVariables:
          row.custom_variables && typeof row.custom_variables === 'object'
            ? row.custom_variables
            : {},
        consent: {
          status: effectiveStatus,
          source: normalizeConsentSource(row.consent_source),
          capturedAt: row.consent_captured_at || undefined,
          proofReference: row.consent_proof_reference || undefined,
          proofNotes: row.consent_proof_notes || undefined,
        },
        isValid: Boolean(normPhone),
        isDuplicateInFile: false,
        isDuplicateInCrm: false,
        isSuppressed,
      };
    });
  } catch (err) {
    console.warn('[importStorage] Failed fetching persisted campaign contacts:', err);
    return [];
  }
}

/**
 * Persists valid contacts into PostgreSQL (`crm_campaign_contacts`) keyed by
 * `normalized_phone`, preserving consent metadata so new campaigns never ask
 * the user to re-upload previously imported lists.
 */
export async function upsertPersistedCampaignContacts(
  contacts: NormalizedContact[]
): Promise<{ success: boolean; savedCount: number; error?: string }> {
  const deduped = new Map<string, NormalizedContact>();
  for (const c of contacts) {
    if (!c.isValid || !c.normalizedPhone || c.isDuplicateInFile) continue;
    deduped.set(c.normalizedPhone, c);
  }

  const rows = Array.from(deduped.values()).map((c) => ({
    normalized_phone: c.normalizedPhone,
    formatted_phone: c.formattedPhone || `+${c.normalizedPhone}`,
    full_name: c.name || 'Valued Buyer',
    email: c.email || null,
    location: c.location || null,
    budget: c.budget || null,
    property_interest: c.propertyInterest || null,
    bhk: c.bhk || null,
    lead_source: c.leadSource || 'CSV Import',
    consent_status: c.isSuppressed ? 'suppressed' : c.consent?.status || 'unverified',
    consent_source: c.consent?.source || 'unverified_import',
    consent_proof_reference: c.consent?.proofReference || null,
    consent_proof_notes: c.consent?.proofNotes || null,
    consent_captured_at: c.consent?.capturedAt || null,
    custom_variables: c.customVariables || {},
    is_suppressed: Boolean(c.isSuppressed || c.consent?.status === 'suppressed'),
    updated_at: new Date().toISOString(),
  }));

  if (rows.length === 0) {
    return { success: true, savedCount: 0 };
  }

  let savedCount = 0;
  try {
    const CHUNK_SIZE = 200;
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const { error } = await crmSupabase
        .from('crm_campaign_contacts')
        .upsert(chunk, { onConflict: 'normalized_phone' });
      if (error) {
        return { success: false, savedCount, error: error.message };
      }
      savedCount += chunk.length;
    }
    return { success: true, savedCount };
  } catch (err: any) {
    return {
      success: false,
      savedCount,
      error: err?.message || 'Unexpected database error persisting contacts',
    };
  }
}

/**
 * Deletes all contacts from the persisted CRM contact pool when explicitly cleared by staff.
 */
export async function clearPersistedCampaignContacts(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const { error } = await crmSupabase
      .from('crm_campaign_contacts')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed clearing persisted contacts' };
  }
}

/**
 * Fetches persisted import history records from PostgreSQL (`crm_campaign_imports`).
 */
export async function fetchPersistedImportHistory(): Promise<ImportHistoryRecord[]> {
  try {
    const { data, error } = await crmSupabase
      .from('crm_campaign_imports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !Array.isArray(data)) {
      return [];
    }

    return data.map((row: any): ImportHistoryRecord => ({
      id: row.id,
      originalFilename: row.original_filename || 'Import',
      fileSizeBytes: Number(row.file_size_bytes || 0),
      totalRows: Number(row.total_rows || 0),
      validRows: Number(row.valid_rows || 0),
      invalidRows: Number(row.invalid_rows || 0),
      duplicateRows: Number(row.duplicate_rows || 0),
      excludedRows: Number(row.excluded_rows || 0),
      consentEligibleRows: Number(row.consent_eligible_rows || 0),
      columnMapping: row.column_mapping || {},
      errorReport: Array.isArray(row.error_report) ? row.error_report : [],
      createdAt: row.created_at || new Date().toISOString(),
    }));
  } catch {
    return [];
  }
}

/**
 * Best-effort persistence of import audit metadata into `crm_campaign_imports`.
 */
export async function savePersistedImportHistory(record: ImportHistoryRecord): Promise<void> {
  try {
    await crmSupabase.from('crm_campaign_imports').insert({
      original_filename: record.originalFilename,
      file_size_bytes: record.fileSizeBytes,
      total_rows: record.totalRows,
      valid_rows: record.validRows,
      invalid_rows: record.invalidRows,
      duplicate_rows: record.duplicateRows,
      excluded_rows: record.excludedRows,
      consent_eligible_rows: record.consentEligibleRows,
      column_mapping: record.columnMapping || {},
      error_report: record.errorReport || [],
    });
  } catch (err) {
    console.warn('[importStorage] Failed saving persisted import history:', err);
  }
}
