export type DocumentStatus = 'UPLOADED' | 'PROCESSING' | 'INDEXED' | 'FAILED';

export interface DocumentDto {
  id: string;
  title: string;
  originalFileName?: string;
  uploadedBy?: string;
  version?: string;
  fileSizeBytes?: number;
  status: DocumentStatus;
  chunkCount?: number;
  uploadedAt: string;
  indexedAt?: string;
  errorMessage?: string;
}
