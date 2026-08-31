export interface Citation {
  documentId?: string;
  documentTitle: string;
  originalFileName?: string;
  section?: string;
  page?: number;
  /** Page number as printed in the document (differs from the PDF index). */
  printedPage?: string;
  excerpt: string;
  score: number;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  citations?: Citation[];
  createdAt: string;
}

export interface AskRequest {
  conversationId: string;
  question: string;
  /** The uploaded document the question is about. */
  documentId: string;
}

export interface AskResponse {
  messageId: string;
  answer: string;
  citations: Citation[];
}
