export interface Citation {
  documentId?: string;
  documentTitle: string;
  book: string;
  section: string;
  page: number;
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
  bookFilter?: string;
}

export interface AskResponse {
  messageId: string;
  answer: string;
  citations: Citation[];
}
