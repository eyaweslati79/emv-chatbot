export type DocumentStatus = 'UPLOADED' | 'PROCESSING' | 'INDEXED' | 'FAILED';

export interface DocumentDto {
  id: string;
  title: string;
  book: string;
  technology?: string;
  version?: string;
  fileName?: string;
  fileSizeBytes?: number;
  status: DocumentStatus;
  chunkCount?: number;
  uploadedAt: string;
  indexedAt?: string;
}

export interface UploadDocumentRequest {
  title: string;
  book: string;
  technology?: string;
  version?: string;
  fileName?: string;
  fileSizeBytes?: number;
}
