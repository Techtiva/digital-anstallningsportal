// FAQ (Frequently Asked Questions) types

/**
 * Core FAQ data structure from database
 */
export interface FAQ {
  id: number;
  question: string;
  answer: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Simplified FAQ for client-side display
 * (without metadata fields)
 */
export interface FAQDisplay {
  id: number;
  question: string;
  answer: string;
  display_order: number;
}

/**
 * API response for fetching FAQs
 */
export interface FAQsResponse {
  faqs: FAQ[];
}

/**
 * API response for single FAQ operations
 */
export interface FAQActionResponse {
  success: boolean;
  message: string;
  faq?: FAQ;
}

/**
 * Create/Update FAQ payload
 */
export interface CreateFAQPayload {
  question: string;
  answer: string;
  display_order: number;
  is_active?: boolean;
}

/**
 * Update FAQ payload
 */
export interface UpdateFAQPayload extends Partial<CreateFAQPayload> {
  id: number;
}

/**
 * Database row structure for FAQ
 */
export interface FAQRow {
  id: number;
  question: string;
  answer: string;
  display_order: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

/**
 * Quick start guide step
 */
export interface QuickStartStep {
  title: string;
  description: string;
  icon: React.ReactNode;
}

/**
 * Help category
 */
export interface HelpCategory {
  title: string;
  description: string;
  icon: React.ReactNode;
  link?: string;
}
