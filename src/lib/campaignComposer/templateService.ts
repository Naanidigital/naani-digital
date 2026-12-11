// ==============================================================================
// WhatsApp Template Service & Variable Resolver (Stage 3)
// Representative Meta Cloud API WhatsApp Templates for Naani Projects
// ==============================================================================

import {
  WhatsAppTemplate,
  TemplateComponent,
  TemplateTranslation,
  VariableMapping,
  WhatsAppTemplateCategory,
} from './types';

// Curated collection of Meta-approved and review-state templates
export const MOCK_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'tmpl_canny_aravindham1_00',
    name: 'canny_aravindham1',
    category: 'MARKETING',
    defaultLanguage: 'en',
    lastUpdated: '2026-11-25T10:00:00Z',
    qualityScore: 'HIGH',
    translations: [
      {
        code: 'en',
        languageName: 'English (en)',
        status: 'APPROVED',
        components: [
          {
            type: 'HEADER',
            format: 'IMAGE',
            example: {
              header_text: ['/assets/canny-aravindam/canny-aravindam-clubhouse.jpg'],
            },
          },
          {
            type: 'BODY',
            text: 'Hello, welcome to Canny Aravindam by Naani Projects. Discover premium luxury 3 BHK apartments in Kompally with grand amenities and lush landscapes.',
          },
          {
            type: 'FOOTER',
            text: 'Naani Projects • Hyderabad',
          },
          {
            type: 'BUTTONS',
            buttons: [
              {
                type: 'QUICK_REPLY',
                text: 'Schedule Site Visit',
              },
              {
                type: 'URL',
                text: 'View Project Details',
                url: 'https://naani.in/canny-aravindam',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_cascades_launch_01',
    name: 'cascades_launch_invitation',
    category: 'MARKETING',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-11-20T10:30:00Z',
    qualityScore: 'HIGH',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'APPROVED',
        components: [
          {
            type: 'HEADER',
            format: 'IMAGE',
            example: {
              header_text: ['/cascades/the-cascades-neopolis-elevation-hero.jpg'],
            },
          },
          {
            type: 'BODY',
            text: 'Hello {{1}},\n\nYou are cordially invited to the exclusive preview of {{2}} located in {{3}}. Experience ultra-luxury high-rise residences with panoramic sky decks and 60,000 sq.ft. clubhouse.\n\nReply to this message or tap below to reserve your priority site visit.',
            example: {
              body_text: [['Srikanth Rao', 'The Cascades', 'Neopolis, Kokapet']],
            },
          },
          {
            type: 'FOOTER',
            text: 'Naani Projects • TS RERA Approved P02400007890',
          },
          {
            type: 'BUTTONS',
            buttons: [
              {
                type: 'QUICK_REPLY',
                text: 'Schedule Site Visit',
              },
              {
                type: 'URL',
                text: 'View Project Details',
                url: 'https://naani.in/the-cascades-neopolis',
              },
            ],
          },
        ],
      },
      {
        code: 'te',
        languageName: 'Telugu (తెలుగు)',
        status: 'APPROVED',
        components: [
          {
            type: 'HEADER',
            format: 'IMAGE',
            example: {
              header_text: ['/cascades/the-cascades-neopolis-elevation-hero.jpg'],
            },
          },
          {
            type: 'BODY',
            text: 'నమస్కారం {{1}},\n\n{{3}} లో ప్రతిష్టాత్మకంగా నిర్మిస్తున్న {{2}} ప్రాజెక్ట్ ప్రత్యేక వీక్షణకు మిమ్మల్ని సాదరంగా ఆహ్వానిస్తున్నాము. అత్యాధునిక స్కై డెక్స్ మరియు 60,000 చ.అ. క్లబ్‌హౌస్ అనుభూతిని పొందండి.\n\nమీ సైట్ విజిట్ కోసం క్రింది బటన్ నొక్కండి.',
            example: {
              body_text: [['శ్రీకాంత్ గారు', 'ది క్యాస్కేడ్స్', 'నియోపోలిస్, కోకాపేట్']],
            },
          },
          {
            type: 'FOOTER',
            text: 'నాని ప్రాజెక్ట్స్ • తెలంగాణ రెరా ఆమోదితం',
          },
          {
            type: 'BUTTONS',
            buttons: [
              {
                type: 'QUICK_REPLY',
                text: 'సైట్ విజిట్ బుక్ చేయండి',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_price_drop_alert_02',
    name: 'property_price_drop_alert',
    category: 'MARKETING',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-11-18T14:15:00Z',
    qualityScore: 'HIGH',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'APPROVED',
        components: [
          {
            type: 'HEADER',
            format: 'TEXT',
            text: 'Exclusive Price Advantage: {{1}}',
            example: {
              header_text: ['Limited 3 BHK Release'],
            },
          },
          {
            type: 'BODY',
            text: 'Dear {{1}},\n\nSpecial festive pricing has just been announced for {{2}} in {{3}}. Premium units starting at ₹{{4}} for pre-registered buyers only.\n\nSlots are limited. Contact our relationship team today.',
            example: {
              body_text: [['Ananya Sharma', 'Rise with 9', 'Financial District', '2.85 Cr']],
            },
          },
          {
            type: 'FOOTER',
            text: 'Naani Projects Investment Advisory',
          },
          {
            type: 'BUTTONS',
            buttons: [
              {
                type: 'URL',
                text: 'Claim Offer',
                url: 'https://naani.in/contact',
              },
            ],
          },
        ],
      },
      {
        code: 'hi',
        languageName: 'Hindi (हिन्दी)',
        status: 'APPROVED',
        components: [
          {
            type: 'HEADER',
            format: 'TEXT',
            text: 'विशेष मूल्य लाभ: {{1}}',
          },
          {
            type: 'BODY',
            text: 'नमस्ते {{1}},\n\n{{3}} स्थित {{2}} के लिए सीमित समय का विशेष ऑफर घोषित किया गया है। कीमतें ₹{{4}} से शुरू।\n\nआज ही अपने सलाहकार से संपर्क करें।',
          },
          {
            type: 'FOOTER',
            text: 'नानी प्रोजेक्ट्स एडवाइजरी',
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_open_house_weekend_03',
    name: 'weekend_open_house_invite',
    category: 'MARKETING',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-11-15T09:00:00Z',
    qualityScore: 'MEDIUM',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'APPROVED',
        components: [
          {
            type: 'HEADER',
            format: 'TEXT',
            text: 'Weekend Open House Invitation',
          },
          {
            type: 'BODY',
            text: 'Hello {{1}},\n\nJoin us this Saturday & Sunday for the Model Apartment walkthrough of {{2}} at {{3}}.\n\nMeet the master architects, review floor layouts, and enjoy complimentary refreshments.',
            example: {
              body_text: [['Vikram Reddy', 'Pavani Mirai', 'Tellapur']],
            },
          },
          {
            type: 'FOOTER',
            text: 'RSVP Required for entry pass',
          },
          {
            type: 'BUTTONS',
            buttons: [
              {
                type: 'PHONE_NUMBER',
                text: 'Call Concierge',
                phoneNumber: '+919493943946',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_luxury_market_report_04',
    name: 'quarterly_luxury_market_report',
    category: 'MARKETING',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-11-10T12:00:00Z',
    qualityScore: 'HIGH',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'APPROVED',
        components: [
          {
            type: 'HEADER',
            format: 'DOCUMENT',
          },
          {
            type: 'BODY',
            text: 'Hi {{1}},\n\nHere is your Q4 2026 West Hyderabad Real Estate Market Intelligence Report, covering Neopolis, Kokapet, and Gachibowli capital appreciation trends.',
            example: {
              body_text: [['Investor']],
            },
          },
          {
            type: 'FOOTER',
            text: 'Naani Projects Research Desk',
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_site_visit_reminder_05',
    name: 'site_visit_appointment_reminder',
    category: 'UTILITY',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-11-05T16:20:00Z',
    qualityScore: 'HIGH',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'APPROVED',
        components: [
          {
            type: 'BODY',
            text: 'Reminder: Hello {{1}}, your site visit for {{2}} is confirmed for {{3}} at {{4}}.\n\nOur project manager will meet you at the site experience center.',
            example: {
              body_text: [['Rajesh', 'The Cascades', 'Tomorrow', '11:00 AM']],
            },
          },
          {
            type: 'FOOTER',
            text: 'Naani Projects Client Services',
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_crm_auth_otp_06',
    name: 'crm_staff_otp_verification',
    category: 'AUTHENTICATION',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-10-30T08:00:00Z',
    qualityScore: 'HIGH',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'APPROVED',
        components: [
          {
            type: 'BODY',
            text: '{{1}} is your Naani CRM staff verification code. Valid for 10 minutes. Do not share this code with anyone.',
            example: {
              body_text: [['849201']],
            },
          },
          {
            type: 'BUTTONS',
            buttons: [
              {
                type: 'QUICK_REPLY',
                text: 'Copy Code',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_festival_villas_07',
    name: 'festival_exclusive_villas_2026',
    category: 'MARKETING',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-11-22T11:00:00Z',
    qualityScore: 'UNKNOWN',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'PENDING',
        components: [
          {
            type: 'BODY',
            text: 'Dear {{1}}, get ready for our upcoming luxury villa enclave in Mokila. Register now for early-bird discounts.',
          },
        ],
      },
    ],
  },
  {
    id: 'tmpl_unapproved_blast_08',
    name: 'unapproved_promotional_blast',
    category: 'MARKETING',
    defaultLanguage: 'en_US',
    lastUpdated: '2026-11-01T15:00:00Z',
    qualityScore: 'LOW',
    translations: [
      {
        code: 'en_US',
        languageName: 'English (US)',
        status: 'REJECTED',
        components: [
          {
            type: 'BODY',
            text: 'CHEAP FLATS AVAILABLE NOW! Call immediately for unbelievable cash discounts.',
          },
        ],
      },
    ],
  },
];

/**
 * Returns all templates
 */
export function getAllWhatsAppTemplates(): WhatsAppTemplate[] {
  return MOCK_WHATSAPP_TEMPLATES;
}

/**
 * Returns only APPROVED templates suitable for campaigns
 */
export function getApprovedTemplates(category?: WhatsAppTemplateCategory): WhatsAppTemplate[] {
  return MOCK_WHATSAPP_TEMPLATES.filter((tmpl) => {
    // Must match category if specified
    if (category && tmpl.category !== category) return false;
    // Must have at least one APPROVED translation
    return tmpl.translations.some((t) => t.status === 'APPROVED');
  });
}

/**
 * Finds a template by its ID or template name
 */
export function getTemplateById(idOrName: string, extraTemplates: WhatsAppTemplate[] = []): WhatsAppTemplate | undefined {
  const pool = extraTemplates.length > 0 ? extraTemplates : MOCK_WHATSAPP_TEMPLATES;
  return pool.find((t) => t.id === idOrName) || pool.find((t) => t.name === idOrName);
}

const STANDARD_FIELD_LABELS: Record<string, string> = {
  name: 'Recipient name',
  location: 'Location',
  propertyInterest: 'Project name',
  property_interest: 'Project name',
  budget: 'Budget',
  bhk: 'BHK configuration',
  leadSource: 'Lead source',
  lead_source: 'Lead source',
  phone: 'Phone number',
  email: 'Email address',
};

/**
 * Human-readable label for a variable mapping's source field.
 */
export function getSourceFieldLabel(mapping?: VariableMapping): string {
  if (!mapping) return 'Unmapped';
  if (mapping.sourceType === 'static') return 'Static campaign value';
  if (!mapping.sourceField) return 'Unmapped field';
  return STANDARD_FIELD_LABELS[mapping.sourceField] || mapping.sourceField;
}

/**
 * Safely reads a recipient attribute supporting camelCase, snake_case, and customVariables.
 */
export function getRecipientFieldValue(recipient: Record<string, any> | undefined, sourceField?: string): string {
  if (!recipient || !sourceField) return '';

  const aliasMap: Record<string, string[]> = {
    propertyInterest: ['propertyInterest', 'property_interest'],
    property_interest: ['propertyInterest', 'property_interest'],
    leadSource: ['leadSource', 'lead_source'],
    lead_source: ['leadSource', 'lead_source'],
    phone: ['formattedPhone', 'rawPhone', 'normalizedPhone', 'phone'],
  };

  const keysToTry = aliasMap[sourceField] || [sourceField];
  for (const key of keysToTry) {
    const val = recipient[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }

  if (recipient.customVariables && typeof recipient.customVariables === 'object') {
    for (const key of keysToTry) {
      const val = recipient.customVariables[key];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        return String(val).trim();
      }
    }
  }

  return '';
}

export interface ResolvedPlaceholderDetail {
  placeholder: string;
  componentType: 'HEADER' | 'BODY';
  isMapped: boolean;
  isMissingValue: boolean;
  sourceType: 'field' | 'static' | 'unmapped';
  sourceLabel: string;
  resolvedValue: string;
  usedFallback: boolean;
  warningMessage?: string;
}

/**
 * Resolves full diagnostics for a single template placeholder.
 */
export function resolvePlaceholderDetails(
  placeholder: string,
  componentType: 'HEADER' | 'BODY',
  mappings: VariableMapping[],
  recipient: Record<string, any>
): ResolvedPlaceholderDetail {
  const mapping = mappings.find(
    (m) => m.placeholder === placeholder && m.componentType === componentType
  );

  if (!mapping) {
    return {
      placeholder,
      componentType,
      isMapped: false,
      isMissingValue: true,
      sourceType: 'unmapped',
      sourceLabel: 'Unmapped',
      resolvedValue: `[${placeholder}]`,
      usedFallback: false,
      warningMessage: `Variable ${placeholder} (${componentType}) is not mapped to any contact field or static text.`,
    };
  }

  const sourceLabel = getSourceFieldLabel(mapping);

  if (mapping.sourceType === 'static') {
    const staticVal = mapping.staticValue?.trim() || '';
    const fallbackVal = mapping.fallbackValue?.trim() || '';
    if (staticVal) {
      return {
        placeholder,
        componentType,
        isMapped: true,
        isMissingValue: false,
        sourceType: 'static',
        sourceLabel,
        resolvedValue: staticVal,
        usedFallback: false,
      };
    }
    if (fallbackVal) {
      return {
        placeholder,
        componentType,
        isMapped: true,
        isMissingValue: false,
        sourceType: 'static',
        sourceLabel,
        resolvedValue: fallbackVal,
        usedFallback: true,
        warningMessage: `Static value is empty for ${placeholder}; using fallback "${fallbackVal}".`,
      };
    }
    return {
      placeholder,
      componentType,
      isMapped: true,
      isMissingValue: true,
      sourceType: 'static',
      sourceLabel,
      resolvedValue: `[${placeholder}]`,
      usedFallback: false,
      warningMessage: `Static value and fallback are both empty for ${placeholder}.`,
    };
  }

  // Contact field mapping
  const fieldVal = getRecipientFieldValue(recipient, mapping.sourceField);
  if (fieldVal) {
    return {
      placeholder,
      componentType,
      isMapped: true,
      isMissingValue: false,
      sourceType: 'field',
      sourceLabel,
      resolvedValue: fieldVal,
      usedFallback: false,
    };
  }

  const fallbackVal = mapping.fallbackValue?.trim() || '';
  if (fallbackVal) {
    return {
      placeholder,
      componentType,
      isMapped: true,
      isMissingValue: false,
      sourceType: 'field',
      sourceLabel,
      resolvedValue: fallbackVal,
      usedFallback: true,
    };
  }

  return {
    placeholder,
    componentType,
    isMapped: true,
    isMissingValue: true,
    sourceType: 'field',
    sourceLabel,
    resolvedValue: `[${placeholder}]`,
    usedFallback: false,
    warningMessage: `Recipient is missing "${sourceLabel}" and no fallback value is set for ${placeholder}.`,
  };
}

/**
 * Infers context-aware variable mappings from template wording.
 */
export function buildSmartVariableMappings(
  components: TemplateComponent[],
  existingMappings: VariableMapping[] = [],
  preserveExisting: boolean = false
): VariableMapping[] {
  const placeholders = getTemplatePlaceholders(components);
  const bodyText = components.find((c) => c.type === 'BODY')?.text || '';
  const headerText = components.find((c) => c.type === 'HEADER')?.text || '';

  return placeholders.map(({ placeholder, componentType }, idx) => {
    if (preserveExisting) {
      const existing = existingMappings.find(
        (m) => m.placeholder === placeholder && m.componentType === componentType
      );
      if (existing) return existing;
    }

    const sourceText = componentType === 'HEADER' ? headerText : bodyText;
    const escaped = placeholder.replace(/[{}]/g, '\\$&');
    const contextRegex = new RegExp(`([^\\n]{0,45})${escaped}`, 'i');
    const contextMatch = sourceText.match(contextRegex);
    const before = (contextMatch?.[1] || '').toLowerCase();

    let sourceField: VariableMapping['sourceField'] = 'name';
    let fallback = 'Valued Buyer';

    if (/located in|in\s+$|location|area|city/.test(before)) {
      sourceField = 'location';
      fallback = 'Hyderabad';
    } else if (/preview of|walkthrough of|visit for|for\s+$|at\s+$|project|property/.test(before)) {
      sourceField = 'propertyInterest';
      fallback = 'our premier project';
    } else if (/₹|price|starting at|budget|cost/.test(before)) {
      sourceField = 'budget';
      fallback = 'Competitive Market Pricing';
    } else if (/bhk|configuration|bedroom/.test(before)) {
      sourceField = 'bhk';
      fallback = '3 BHK';
    } else if (/hello|hi|dear|నమస్కారం|नमस्ते/.test(before) || idx === 0) {
      sourceField = 'name';
      fallback = 'Valued Buyer';
    } else if (idx === 1) {
      sourceField = 'propertyInterest';
      fallback = 'our premier project';
    } else if (idx === 2) {
      sourceField = 'location';
      fallback = 'Hyderabad';
    } else if (idx === 3) {
      sourceField = 'budget';
      fallback = 'Competitive Market Pricing';
    }

    return {
      placeholder,
      componentType,
      sourceType: 'field',
      sourceField,
      staticValue: '',
      fallbackValue: fallback,
    };
  });
}

export interface HeaderImageInfo {
  imageUrl: string | null;
  metaHandle: string | null;
  status: 'url_available' | 'meta_handle_only' | 'missing' | 'invalid_url';
  reason?: string;
}

function isRenderableImageUrl(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:image/')
  );
}

/**
 * Resolves the authentic image preview source for an IMAGE header component.
 * Never fabricates or substitutes a placeholder project image.
 */
export function resolveHeaderImageInfo(
  headerComp?: TemplateComponent,
  overrideImageUrl?: string | null
): HeaderImageInfo {
  if (!headerComp || headerComp.format !== 'IMAGE') {
    return { imageUrl: null, metaHandle: null, status: 'missing' };
  }

  const rawHandle = headerComp.example?.header_handle?.[0]?.trim() || null;
  const rawHeaderTextUrl = headerComp.example?.header_text?.[0]?.trim() || null;

  if (overrideImageUrl && overrideImageUrl.trim()) {
    if (isRenderableImageUrl(overrideImageUrl)) {
      return { imageUrl: overrideImageUrl.trim(), metaHandle: rawHandle, status: 'url_available' };
    }
    return {
      imageUrl: null,
      metaHandle: rawHandle,
      status: 'invalid_url',
      reason: 'Provided header preview URL is not a valid image link.',
    };
  }

  if (rawHandle && isRenderableImageUrl(rawHandle)) {
    return { imageUrl: rawHandle, metaHandle: rawHandle, status: 'url_available' };
  }

  if (rawHeaderTextUrl && isRenderableImageUrl(rawHeaderTextUrl)) {
    return { imageUrl: rawHeaderTextUrl, metaHandle: rawHandle, status: 'url_available' };
  }

  if (rawHandle) {
    return {
      imageUrl: null,
      metaHandle: rawHandle,
      status: 'meta_handle_only',
      reason: 'Meta resumable media handle is attached; upload or attach a preview image URL to inspect visually.',
    };
  }

  if (rawHeaderTextUrl) {
    return {
      imageUrl: null,
      metaHandle: null,
      status: 'invalid_url',
      reason: `Header media URL "${rawHeaderTextUrl}" is invalid or unsupported.`,
    };
  }

  return {
    imageUrl: null,
    metaHandle: null,
    status: 'missing',
    reason: 'Template header image is missing or not uploaded.',
  };
}

const KNOWN_PROJECTS: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: 'Canny Aravindam', patterns: [/canny[\s_-]*aravindh?am/i] },
  { canonical: 'The Cascades', patterns: [/the[\s_-]*cascades/i, /\bcascades\b/i] },
  { canonical: 'Pavani Mirai', patterns: [/pavani[\s_-]*mirai/i] },
  { canonical: 'Pavani Felicity', patterns: [/pavani[\s_-]*felicity/i] },
  { canonical: 'Rise with 9', patterns: [/rise[\s_-]*with[\s_-]*9/i] },
  { canonical: 'Urbanrise On Cloud 33', patterns: [/urbanrise.*cloud[\s_-]*33/i, /cloud[\s_-]*33/i] },
  { canonical: 'Urbanrise Sky Habitat', patterns: [/sky[\s_-]*habitat/i] },
  { canonical: 'Park Avenue', patterns: [/park[\s_-]*avenue/i] },
  { canonical: 'Sunyuga Vantara', patterns: [/sunyuga[\s_-]*vantara/i] },
  { canonical: 'Brigade Kompally', patterns: [/brigade[\s_-]*kompally/i] },
  { canonical: 'Casagrand Evon', patterns: [/casagrand[\s_-]*evon/i] },
  { canonical: 'Aparna Serenity', patterns: [/aparna[\s_-]*serenity/i] },
];

export interface TemplateProjectConsistency {
  templateProject: string | null;
  effectiveMessageProject: string | null;
  recipientProject: string | null;
  hasMismatch: boolean;
  isExplicitStaticOverride: boolean;
  severity: 'ok' | 'info' | 'warning';
  summary: string;
}

/**
 * Identifies if template copy or static variable mapping promotes a specific project
 * and detects mismatches with the active simulated recipient's assigned project.
 */
export function analyzeTemplateRecipientConsistency(
  templateName: string,
  components: TemplateComponent[],
  variableMappings: VariableMapping[],
  recipient?: Record<string, any>
): TemplateProjectConsistency {
  const headerText = components.find((c) => c.type === 'HEADER')?.text || '';
  const bodyText = components.find((c) => c.type === 'BODY')?.text || '';
  const combinedCopy = `${templateName} ${headerText} ${bodyText}`;

  let templateProject: string | null = null;
  for (const proj of KNOWN_PROJECTS) {
    if (proj.patterns.some((rx) => rx.test(combinedCopy))) {
      templateProject = proj.canonical;
      break;
    }
  }

  const recipientProject = getRecipientFieldValue(recipient, 'propertyInterest') || null;

  // Check if a placeholder is dynamically mapped to project or statically overridden
  const projectFieldMapping = variableMappings.find(
    (m) => m.sourceType === 'field' && (m.sourceField === 'propertyInterest' || m.sourceField === 'property_interest')
  );
  const staticMappings = variableMappings.filter((m) => m.sourceType === 'static' && m.staticValue?.trim());
  let staticOverrideProject: string | null = null;
  for (const sm of staticMappings) {
    const val = sm.staticValue!.trim();
    const matched = KNOWN_PROJECTS.find((p) => p.patterns.some((rx) => rx.test(val)));
    if (matched) {
      staticOverrideProject = matched.canonical;
      break;
    }
  }

  // Note: static template body project text (e.g. canny_aravindham1) takes precedence if body has no project placeholder
  const effectiveMessageProject =
    staticOverrideProject ||
    (templateProject && !projectFieldMapping ? templateProject : null) ||
    (projectFieldMapping ? recipientProject : null) ||
    templateProject;

  if (!recipientProject || !effectiveMessageProject) {
    return {
      templateProject,
      effectiveMessageProject,
      recipientProject,
      hasMismatch: false,
      isExplicitStaticOverride: Boolean(staticOverrideProject),
      severity: 'ok',
      summary: 'Active recipient and selected template are synchronized.',
    };
  }

  const normRec = recipientProject.toLowerCase().trim();
  const normMsg = effectiveMessageProject.toLowerCase().trim();
  const projectsMatch = normRec === normMsg || normRec.includes(normMsg) || normMsg.includes(normRec);

  if (projectsMatch) {
    return {
      templateProject,
      effectiveMessageProject,
      recipientProject,
      hasMismatch: false,
      isExplicitStaticOverride: Boolean(staticOverrideProject),
      severity: 'ok',
      summary: `Recipient project (${recipientProject}) matches template content (${effectiveMessageProject}).`,
    };
  }

  if (staticOverrideProject) {
    return {
      templateProject,
      effectiveMessageProject,
      recipientProject,
      hasMismatch: true,
      isExplicitStaticOverride: true,
      severity: 'info',
      summary: `Cross-promotion configured: Recipient project is "${recipientProject}", while campaign static mapping targets "${effectiveMessageProject}".`,
    };
  }

  return {
    templateProject,
    effectiveMessageProject,
    recipientProject,
    hasMismatch: true,
    isExplicitStaticOverride: false,
    severity: 'warning',
    summary: `Project Mismatch: Active recipient is interested in "${recipientProject}", but selected template promotes "${effectiveMessageProject}". Verify audience filters or choose a matching template.`,
  };
}

export interface PreviewRecipientSelection {
  recipient: Partial<NormalizedContact> & Record<string, any>;
  matchingRecipients: NormalizedContact[];
  safeIndex: number;
  isSampleFallback: boolean;
  sampleReason: string | null;
  templateProject: string | null;
}

const PROJECT_DEFAULT_LOCATIONS: Record<string, string> = {
  'Canny Aravindam': 'Kompally, Hyderabad',
  'The Cascades': 'Neopolis, Kokapet',
  'Pavani Mirai': 'Financial District, Hyderabad',
  'Pavani Felicity': 'Nellore',
  'Rise with 9': 'Financial District, Hyderabad',
  'Urbanrise On Cloud 33': 'Bachupally, Hyderabad',
  'Urbanrise Sky Habitat': 'Miyapur, Hyderabad',
  'Park Avenue': 'Hyderabad',
  'Sunyuga Vantara': 'Gachibowli, Hyderabad',
  'Brigade Kompally': 'Kompally, Hyderabad',
  'Casagrand Evon': 'Kompally, Hyderabad',
  'Aparna Serenity': 'Kompally, Hyderabad',
};

/**
 * Infers the canonical project name promoted by a template or its static variable mappings.
 */
export function inferTemplateProjectName(
  templateName: string,
  components: TemplateComponent[],
  variableMappings: VariableMapping[] = []
): string | null {
  const headerText = components.find((c) => c.type === 'HEADER')?.text || '';
  const bodyText = components.find((c) => c.type === 'BODY')?.text || '';
  const combinedCopy = `${templateName} ${headerText} ${bodyText}`;

  for (const proj of KNOWN_PROJECTS) {
    if (proj.patterns.some((rx) => rx.test(combinedCopy))) {
      return proj.canonical;
    }
  }

  for (const sm of variableMappings) {
    if (sm.sourceType === 'static' && sm.staticValue?.trim()) {
      const matched = KNOWN_PROJECTS.find((p) => p.patterns.some((rx) => rx.test(sm.staticValue!)));
      if (matched) return matched.canonical;
    }
  }

  return null;
}

/**
 * Selects a preview recipient matching the selected template's promoted project.
 * Never falls back to an unrelated project (e.g., The Cascades for Canny Aravindam);
 * instead displays a clearly labeled neutral sample preview when no matching contact exists.
 */
export function selectPreviewRecipient(
  eligibleContacts: NormalizedContact[],
  templateName: string,
  components: TemplateComponent[],
  variableMappings: VariableMapping[],
  requestedIndex: number = 0
): PreviewRecipientSelection {
  const templateProject = inferTemplateProjectName(templateName, components, variableMappings);

  const doesContactMatchProject = (c: NormalizedContact, projectName: string): boolean => {
    const entry = KNOWN_PROJECTS.find((p) => p.canonical === projectName);
    const haystack = `${c.propertyInterest || ''} ${c.customVariables?.property_interest || ''} ${c.customVariables?.project || ''}`.trim();
    if (!haystack) return false;
    if (entry) {
      return entry.patterns.some((rx) => rx.test(haystack));
    }
    return haystack.toLowerCase().includes(projectName.toLowerCase());
  };

  if (eligibleContacts.length > 0) {
    if (templateProject) {
      const matching = eligibleContacts.filter((c) => doesContactMatchProject(c, templateProject));
      if (matching.length > 0) {
        const safeIndex = Math.max(0, requestedIndex) % matching.length;
        return {
          recipient: matching[safeIndex],
          matchingRecipients: matching,
          safeIndex,
          isSampleFallback: false,
          sampleReason: null,
          templateProject,
        };
      }

      return {
        recipient: {
          name: 'Sample Customer',
          formattedPhone: '+91 90000 00000',
          propertyInterest: templateProject,
          location: PROJECT_DEFAULT_LOCATIONS[templateProject] || 'Hyderabad',
          budget: '—',
          bhk: '3 BHK',
        },
        matchingRecipients: [],
        safeIndex: 0,
        isSampleFallback: true,
        sampleReason: `Sample preview shown because no eligible contact matches "${templateProject}".`,
        templateProject,
      };
    }

    const safeIndex = Math.max(0, requestedIndex) % eligibleContacts.length;
    return {
      recipient: eligibleContacts[safeIndex],
      matchingRecipients: eligibleContacts,
      safeIndex,
      isSampleFallback: false,
      sampleReason: null,
      templateProject: null,
    };
  }

  return {
    recipient: {
      name: 'Sample Customer',
      formattedPhone: '+91 90000 00000',
      propertyInterest: templateProject || 'Sample Project',
      location: templateProject ? (PROJECT_DEFAULT_LOCATIONS[templateProject] || 'Hyderabad') : 'Hyderabad',
      budget: '—',
      bhk: '3 BHK',
    },
    matchingRecipients: [],
    safeIndex: 0,
    isSampleFallback: true,
    sampleReason: templateProject
      ? `Sample preview for ${templateProject} (0 verified opted-in recipients).`
      : 'Sample preview (0 verified opted-in recipients).',
    templateProject,
  };
}

/**
 * Merges live CRM database approved templates with built-in Meta reference templates
 * so selecting any approved template never falls back to an unrelated default.
 */
export function mergeApprovedComposerTemplates(
  dbTemplates: Array<{
    id: string;
    template_name: string;
    language: string;
    category: WhatsAppTemplateCategory;
    status: string;
    components: any[];
    updated_at?: string;
    quality_score?: string;
  }> = []
): WhatsAppTemplate[] {
  const merged = new Map<string, WhatsAppTemplate>();

  // Seed with built-in approved templates first
  for (const tmpl of getApprovedTemplates()) {
    merged.set(tmpl.name, {
      ...tmpl,
      translations: tmpl.translations.map((tr) => ({ ...tr, components: [...tr.components] })),
    });
  }

  for (const dbT of dbTemplates) {
    if (dbT.status !== 'APPROVED') continue;
    const existing = merged.get(dbT.template_name);
    const dbComponents: TemplateComponent[] = Array.isArray(dbT.components) ? dbT.components : [];
    const translation: TemplateTranslation = {
      code: dbT.language || 'en',
      languageName: dbT.language || 'English',
      status: 'APPROVED',
      components: dbComponents,
    };

    if (existing) {
      // Preserve authentic header preview URL from seed if DB template header lacks example URL
      const seedHeader = existing.translations.find((t) => t.code === translation.code || t.code.startsWith('en'))?.components.find((c) => c.type === 'HEADER' && c.format === 'IMAGE');
      const dbHeader = translation.components.find((c) => c.type === 'HEADER' && c.format === 'IMAGE');
      if (dbHeader && seedHeader?.example?.header_text?.[0] && !dbHeader.example?.header_text?.[0] && !dbHeader.example?.header_handle?.[0]) {
        dbHeader.example = { ...dbHeader.example, header_text: seedHeader.example.header_text };
      }

      const transIdx = existing.translations.findIndex((t) => t.code === translation.code);
      if (transIdx >= 0) {
        existing.translations[transIdx] = translation;
      } else {
        existing.translations.push(translation);
      }
    } else {
      merged.set(dbT.template_name, {
        id: dbT.id,
        name: dbT.template_name,
        category: dbT.category || 'MARKETING',
        defaultLanguage: dbT.language || 'en',
        translations: [translation],
        lastUpdated: dbT.updated_at || new Date().toISOString(),
        qualityScore: (dbT.quality_score as any) || 'UNKNOWN',
      });
    }
  }

  return Array.from(merged.values());
}

/**
 * Extracts placeholder tokens (e.g. {{1}}, {{2}}) from text in order
 */
export function extractPlaceholders(text?: string): string[] {
  if (!text) return [];
  const regex = /\{\{(\d+)\}\}/g;
  const matches = new Set<string>();
  let match;
  while ((match = regex.exec(text)) !== null) {
    matches.add(match[0]);
  }
  return Array.from(matches).sort((a, b) => {
    const numA = parseInt(a.replace(/[{}]/g, ''), 10);
    const numB = parseInt(b.replace(/[{}]/g, ''), 10);
    return numA - numB;
  });
}

/**
 * Finds all placeholders across all components (HEADER, BODY) of a translation
 */
export function getTemplatePlaceholders(components: TemplateComponent[]): Array<{
  placeholder: string;
  componentType: 'HEADER' | 'BODY';
}> {
  const result: Array<{ placeholder: string; componentType: 'HEADER' | 'BODY' }> = [];

  const header = components.find((c) => c.type === 'HEADER' && c.format === 'TEXT');
  if (header?.text) {
    extractPlaceholders(header.text).forEach((p) => {
      result.push({ placeholder: p, componentType: 'HEADER' });
    });
  }

  const body = components.find((c) => c.type === 'BODY');
  if (body?.text) {
    extractPlaceholders(body.text).forEach((p) => {
      result.push({ placeholder: p, componentType: 'BODY' });
    });
  }

  return result;
}

/**
 * Resolves a single placeholder value given recipient data, variable mappings, and fallbacks
 */
export function resolvePlaceholderValue(
  placeholder: string,
  componentType: 'HEADER' | 'BODY',
  mappings: VariableMapping[],
  recipient: Record<string, any>
): string {
  return resolvePlaceholderDetails(placeholder, componentType, mappings, recipient).resolvedValue;
}

/**
 * Interpolates text replacing all {{1}}, {{2}} tokens with resolved recipient data
 */
export function interpolateComponentText(
  text: string,
  componentType: 'HEADER' | 'BODY',
  mappings: VariableMapping[],
  recipient: Record<string, any>
): string {
  if (!text) return '';
  return text.replace(/\{\{(\d+)\}\}/g, (match) => {
    return resolvePlaceholderValue(match, componentType, mappings, recipient);
  });
}

/**
 * Validates whether all placeholders in a template have mapped values with non-empty fallbacks
 */
export function validateVariableMappings(
  components: TemplateComponent[],
  mappings: VariableMapping[]
): { isValid: boolean; missingMappings: string[]; missingFallbacks: string[] } {
  const placeholders = getTemplatePlaceholders(components);
  const missingMappings: string[] = [];
  const missingFallbacks: string[] = [];

  for (const item of placeholders) {
    const found = mappings.find(
      (m) => m.placeholder === item.placeholder && m.componentType === item.componentType
    );
    if (!found) {
      missingMappings.push(`${item.componentType} ${item.placeholder}`);
    } else {
      if (found.sourceType === 'static' && (!found.staticValue || !found.staticValue.trim())) {
        missingFallbacks.push(`${item.componentType} ${item.placeholder} (empty static value)`);
      } else if (found.sourceType === 'field' && (!found.fallbackValue || !found.fallbackValue.trim())) {
        missingFallbacks.push(`${item.componentType} ${item.placeholder} (requires fallback value)`);
      }
    }
  }

  return {
    isValid: missingMappings.length === 0 && missingFallbacks.length === 0,
    missingMappings,
    missingFallbacks,
  };
}
