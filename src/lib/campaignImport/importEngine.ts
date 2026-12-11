// ==============================================================================
// Chunked Import & Validation Engine (Supports up to 10,000 rows)
// Guarantees non-blocking UI, E.164 normalization, deduplication & consent checks
// ==============================================================================

import {
  RawParsedRow,
  ColumnMapping,
  NormalizedContact,
  ImportValidationReport,
  ConsentMetadata,
  StandardField,
} from './types';
import { normalizePhoneNumber } from './phoneNormalizer';

export interface ProcessImportOptions {
  rows: RawParsedRow[];
  columnMappings: ColumnMapping[];
  defaultConsent?: ConsentMetadata;
  existingCrmPhones?: Map<string, string>; // normalizedPhone -> leadId
  suppressedPhones?: Set<string>;          // set of suppressed E.164 phones
  chunkSize?: number;                      // default 500
  onProgress?: (processed: number, total: number) => void;
}

export interface ProcessImportResult {
  contacts: NormalizedContact[];
  report: ImportValidationReport;
  processingTimeMs: number;
}

/**
 * Processes and validates spreadsheet rows in non-blocking asynchronous chunks.
 */
export async function processSpreadsheetImport(
  options: ProcessImportOptions
): Promise<ProcessImportResult> {
  const startTime = Date.now();
  const {
    rows,
    columnMappings,
    defaultConsent = {
      status: 'unverified',
      source: 'unverified_import',
      capturedAt: new Date().toISOString(),
    },
    existingCrmPhones = new Map<string, string>(),
    suppressedPhones = new Set<string>(),
    chunkSize = 500,
    onProgress,
  } = options;

  // Build lookup map from target field to header name
  const fieldToHeader: Partial<Record<StandardField, string>> = {};
  for (const mapping of columnMappings) {
    if (mapping.targetField !== 'ignore') {
      fieldToHeader[mapping.targetField] = mapping.fileHeader;
    }
  }

  const phoneHeader = fieldToHeader.phone;
  if (!phoneHeader) {
    throw new Error('A column must be mapped to the Phone Number field.');
  }

  const nameHeader = fieldToHeader.name;
  const emailHeader = fieldToHeader.email;
  const locationHeader = fieldToHeader.location;
  const budgetHeader = fieldToHeader.budget;
  const propertyHeader = fieldToHeader.property_interest;
  const bhkHeader = fieldToHeader.bhk;
  const sourceHeader = fieldToHeader.lead_source;
  const consentHeader = fieldToHeader.consent_status;
  const consentSourceHeader = fieldToHeader.consent_source;
  const consentProofHeader = fieldToHeader.consent_proof;
  const consentDateHeader = fieldToHeader.consent_date;

  const contacts: NormalizedContact[] = [];
  const errors: ImportValidationReport['errors'] = [];
  const seenPhonesInFile = new Map<string, number>(); // normalizedPhone -> first rowIndex

  let validCount = 0;
  let invalidCount = 0;
  let duplicateInFileCount = 0;
  let duplicateInCrmCount = 0;
  let suppressedCount = 0;
  let consentEligibleCount = 0;
  let unverifiedCount = 0;

  const total = rows.length;

  // Process rows in asynchronous chunks to avoid blocking the browser main thread
  for (let i = 0; i < total; i += chunkSize) {
    const chunkEnd = Math.min(i + chunkSize, total);
    
    for (let j = i; j < chunkEnd; j++) {
      const rawRow = rows[j];
      const rawData = rawRow.data;
      const rawPhoneVal = rawData[phoneHeader];
      const rawPhoneStr = String(rawPhoneVal || '').trim();

      // 1. Phone Normalization
      const phoneResult = normalizePhoneNumber(rawPhoneStr);

      if (!phoneResult.isValid) {
        invalidCount++;
        errors.push({
          rowIndex: rawRow.rowIndex,
          phone: rawPhoneStr || '[Empty]',
          reason: phoneResult.error || 'Invalid phone format',
        });

        contacts.push({
          rowIndex: rawRow.rowIndex,
          rawPhone: rawPhoneStr,
          normalizedPhone: '',
          formattedPhone: rawPhoneStr,
          name: nameHeader ? String(rawData[nameHeader] || '').trim() : `Contact ${rawRow.rowIndex}`,
          customVariables: {},
          consent: { status: 'unverified', source: 'unverified_import' },
          isValid: false,
          validationError: phoneResult.error,
          isDuplicateInFile: false,
          isDuplicateInCrm: false,
          isSuppressed: false,
        });
        continue;
      }

      const normPhone = phoneResult.normalized;

      // 2. Duplicate Detection within File
      let isDuplicateInFile = false;
      if (seenPhonesInFile.has(normPhone)) {
        isDuplicateInFile = true;
        duplicateInFileCount++;
        errors.push({
          rowIndex: rawRow.rowIndex,
          phone: phoneResult.formatted,
          reason: `Duplicate phone number in file (first seen at row ${seenPhonesInFile.get(normPhone)})`,
        });
      } else {
        seenPhonesInFile.set(normPhone, rawRow.rowIndex);
      }

      // 3. Duplicate Detection against CRM Leads
      const crmLeadId = existingCrmPhones.get(normPhone);
      const isDuplicateInCrm = Boolean(crmLeadId);
      if (isDuplicateInCrm && !isDuplicateInFile) {
        duplicateInCrmCount++;
      }

      // 4. Global Suppression Detection
      const isSuppressed = suppressedPhones.has(normPhone);
      if (isSuppressed) {
        suppressedCount++;
      }

      // 5. Strict Documented Consent Assessment (NEVER fabricate opt-in from phone validity)
      const batchProof = String(defaultConsent.proofReference || defaultConsent.proofNotes || '').trim();
      const hasValidBatchSource =
        Boolean(defaultConsent.source) && defaultConsent.source !== 'unverified_import';
      const hasBatchDocumentedOptIn =
        defaultConsent.status === 'opted_in' && hasValidBatchSource && Boolean(batchProof);

      const rowProof = consentProofHeader ? String(rawData[consentProofHeader] || '').trim() : '';
      const rowSourceRaw = consentSourceHeader ? String(rawData[consentSourceHeader] || '').trim() : '';
      const rowCapturedAt = consentDateHeader ? String(rawData[consentDateHeader] || '').trim() : '';

      const effectiveProof = rowProof || batchProof;
      const effectiveSource = (rowSourceRaw ||
        (hasValidBatchSource ? defaultConsent.source : 'unverified_import')) as ConsentMetadata['source'];

      let rowConsentStatus: ConsentMetadata['status'] = hasBatchDocumentedOptIn ? 'opted_in' : 'unverified';
      let rowConsentSource: ConsentMetadata['source'] = hasBatchDocumentedOptIn
        ? effectiveSource
        : 'unverified_import';
      let rowProofNotes = defaultConsent.proofNotes;

      if (consentHeader && rawData[consentHeader] !== undefined && String(rawData[consentHeader]).trim() !== '') {
        const val = String(rawData[consentHeader]).toLowerCase().trim();
        if (['no', 'false', 'opted_out', '0', 'unsubscribed', 'stop'].includes(val)) {
          rowConsentStatus = 'opted_out';
          rowConsentSource = (rowSourceRaw || 'csv_import') as ConsentMetadata['source'];
        } else if (['yes', 'true', 'opted_in', '1', 'subscribed', 'confirmed'].includes(val)) {
          // Promote ONLY when documented proof or documented consent source is supplied
          const hasPerRowEvidence =
            Boolean(rowProof) ||
            (Boolean(rowSourceRaw) && rowSourceRaw.toLowerCase() !== 'unverified_import');
          const hasDocumentedSourceAndProof =
            hasPerRowEvidence || (hasValidBatchSource && Boolean(batchProof));

          if (hasDocumentedSourceAndProof) {
            rowConsentStatus = 'opted_in';
            rowConsentSource = (rowSourceRaw || (hasValidBatchSource ? defaultConsent.source : 'csv_import')) as ConsentMetadata['source'];
          } else {
            rowConsentStatus = 'unverified';
            rowConsentSource = 'unverified_import';
            rowProofNotes = 'Opt-in column marked yes/opted_in without documented consent_source or consent_proof.';
          }
        } else {
          rowConsentStatus = 'unverified';
          rowConsentSource = 'unverified_import';
        }
      }

      if (defaultConsent.status === 'opted_out') {
        rowConsentStatus = 'opted_out';
      }

      if (isSuppressed) {
        rowConsentStatus = 'suppressed';
      }

      if (!isDuplicateInFile) {
        if (rowConsentStatus === 'opted_in') {
          consentEligibleCount++;
        } else if (rowConsentStatus === 'unverified') {
          unverifiedCount++;
        }
      }

      // 6. Extract Custom Variables for WhatsApp Template Placeholders
      const customVariables: Record<string, string> = {};
      for (const [header, cellVal] of Object.entries(rawData)) {
        if (cellVal !== undefined && cellVal !== null && String(cellVal).trim() !== '') {
          // Normalize header key for template interpolation (e.g. {{name}}, {{project}})
          const cleanKey = header.toLowerCase().replace(/[^a-z0-9_]/g, '_');
          customVariables[cleanKey] = String(cellVal).trim();
        }
      }

      const contact: NormalizedContact = {
        rowIndex: rawRow.rowIndex,
        rawPhone: rawPhoneStr,
        normalizedPhone: normPhone,
        formattedPhone: phoneResult.formatted,
        name: nameHeader ? String(rawData[nameHeader] || '').trim() || `Contact ${rawRow.rowIndex}` : `Contact ${rawRow.rowIndex}`,
        email: emailHeader ? String(rawData[emailHeader] || '').trim() : undefined,
        location: locationHeader ? String(rawData[locationHeader] || '').trim() : undefined,
        budget: budgetHeader ? String(rawData[budgetHeader] || '').trim() : undefined,
        propertyInterest: propertyHeader ? String(rawData[propertyHeader] || '').trim() : undefined,
        bhk: bhkHeader ? String(rawData[bhkHeader] || '').trim() : undefined,
        leadSource: sourceHeader ? String(rawData[sourceHeader] || '').trim() : 'CSV Import',
        customVariables,
        consent: {
          status: rowConsentStatus,
          source: rowConsentSource,
          capturedAt: rowCapturedAt || defaultConsent.capturedAt || new Date().toISOString(),
          proofReference: effectiveProof || undefined,
          proofNotes: rowProofNotes,
        },
        isValid: !isDuplicateInFile,
        isDuplicateInFile,
        isDuplicateInCrm,
        isSuppressed,
        crmLeadId,
      };

      if (!isDuplicateInFile) {
        validCount++;
      }

      contacts.push(contact);
    }

    if (onProgress) {
      onProgress(chunkEnd, total);
    }

    // Yield control to event loop to keep the UI completely responsive
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const report: ImportValidationReport = {
    totalRows: total,
    validRows: validCount,
    invalidRows: invalidCount,
    duplicateInFileRows: duplicateInFileCount,
    duplicateInCrmRows: duplicateInCrmCount,
    suppressedRows: suppressedCount,
    consentEligibleRows: consentEligibleCount,
    unverifiedRows: unverifiedCount,
    errors,
  };

  const processingTimeMs = Date.now() - startTime;

  return {
    contacts,
    report,
    processingTimeMs,
  };
}
