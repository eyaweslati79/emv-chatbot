import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentService } from '../../core/services/document.service';
import { AuthService } from '../../core/services/auth.service';
import { DocumentDto } from '../../core/models/document.model';

@Component({
  selector: 'app-documents',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="docs-container">
      <div class="docs-header">
        <div>
          <h2>My Documents</h2>
          <p>PDF documents you uploaded and made searchable by the assistant</p>
        </div>

        <label class="btn btn-primary upload-label" [class.disabled]="uploading()">
          <input type="file" accept="application/pdf,.pdf" (change)="onFileSelected($event)" hidden />
          {{ uploading() ? 'Uploading…' : '+ Upload PDF' }}
        </label>
      </div>

      <div class="banner" *ngIf="statusMessage()" [ngClass]="statusKind()">
        <span>{{ statusMessage() }}</span>
        <button class="banner-close" (click)="statusMessage.set('')">✕</button>
      </div>

      <div class="table-card">
        <table class="docs-table">
          <thead>
            <tr>
              <th>Document</th>
              <th>Uploaded by</th>
              <th>Status</th>
              <th>Chunks</th>
              <th>Uploaded</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let doc of documents()">
              <td>
                <div class="doc-title">{{ doc.title }}</div>
                <div class="doc-file">{{ doc.originalFileName || 'PDF file' }}</div>
                <div class="doc-error" *ngIf="doc.errorMessage">{{ doc.errorMessage }}</div>
              </td>
              <td class="muted">{{ doc.uploadedBy }}</td>
              <td>
                <span class="status-pill" [ngClass]="'status-' + doc.status.toLowerCase()">
                  {{ doc.status }}
                </span>
              </td>
              <td>{{ doc.chunkCount ?? '-' }}</td>
              <td class="muted">{{ doc.uploadedAt | date:'short' }}</td>
              <td class="action-cell">
                <button
                  *ngIf="doc.status === 'UPLOADED' || doc.status === 'FAILED'"
                  class="btn-action btn-index"
                  (click)="indexDoc(doc.id)"
                  title="Run RAG indexing">
                  ⚡ Index
                </button>
                <button
                  *ngIf="doc.status === 'INDEXED'"
                  class="btn-action btn-reindex"
                  (click)="reindexDoc(doc.id)"
                  title="Re-index">
                  🔄 Re-index
                </button>
                <button class="btn-action btn-delete" (click)="deleteDoc(doc.id)" title="Delete">
                  🗑️
                </button>
              </td>
            </tr>

            <tr *ngIf="documents().length === 0">
              <td colspan="6" class="empty-row">
                No documents yet. Upload a PDF to start asking questions about it.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .docs-container { display: flex; flex-direction: column; gap: 1.5rem; }

    .docs-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .docs-header h2 { margin: 0; font-size: 1.5rem; color: #f8fafc; }
    .docs-header p { margin: 0.25rem 0 0 0; color: #94a3b8; font-size: 0.9rem; }

    .btn {
      padding: 0.5rem 1rem;
      border-radius: 0.375rem;
      border: none;
      cursor: pointer;
      font-weight: 600;
      font-size: 0.85rem;
    }

    .btn-primary { background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; }
    .upload-label { display: inline-block; }
    .upload-label.disabled { opacity: 0.6; pointer-events: none; }

    .banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.7rem 1rem;
      border-radius: 0.5rem;
      font-size: 0.85rem;
    }

    .banner.info { background: rgba(56, 189, 248, 0.15); color: #7dd3fc; }
    .banner.success { background: rgba(74, 222, 128, 0.15); color: #86efac; }
    .banner.error { background: rgba(248, 113, 113, 0.15); color: #fca5a5; }
    .banner-close { background: none; border: none; color: inherit; cursor: pointer; }

    .table-card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 0.75rem;
      overflow: auto;
    }

    .docs-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem; }

    .docs-table th {
      background: #0f172a;
      padding: 0.85rem 1rem;
      color: #94a3b8;
      font-weight: 600;
      border-bottom: 1px solid #334155;
      white-space: nowrap;
    }

    .docs-table td {
      padding: 0.85rem 1rem;
      border-bottom: 1px solid #334155;
      color: #e2e8f0;
      vertical-align: top;
    }

    .doc-title { font-weight: 600; color: #f8fafc; }
    .doc-file { font-size: 0.75rem; color: #64748b; margin-top: 0.15rem; word-break: break-all; }
    .doc-error { font-size: 0.75rem; color: #fca5a5; margin-top: 0.25rem; }
    .muted { color: #94a3b8; font-size: 0.8rem; }

    .status-pill {
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.7rem;
      font-weight: 700;
      white-space: nowrap;
    }

    .status-indexed { background: #166534; color: #86efac; }
    .status-uploaded { background: #78350f; color: #fcd34d; }
    .status-processing { background: #1e3a8a; color: #93c5fd; }
    .status-failed { background: #991b1b; color: #fca5a5; }

    .action-cell { display: flex; gap: 0.4rem; flex-wrap: wrap; }

    .btn-action {
      background: #334155;
      border: none;
      color: #cbd5e1;
      padding: 0.3rem 0.6rem;
      border-radius: 0.375rem;
      cursor: pointer;
      font-size: 0.75rem;
      white-space: nowrap;
    }

    .btn-index:hover { background: #0ea5e9; color: #0f172a; }
    .btn-reindex:hover { background: #6366f1; color: white; }
    .btn-delete:hover { background: #991b1b; color: #fca5a5; }

    .empty-row { text-align: center; color: #64748b; padding: 2rem; }
  `]
})
export class DocumentsComponent implements OnInit {
  documents = signal<DocumentDto[]>([]);
  uploading = signal(false);
  statusMessage = signal('');
  statusKind = signal<'info' | 'success' | 'error'>('info');

  constructor(
    private documentService: DocumentService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadDocuments();
  }

  loadDocuments(): void {
    this.documentService.getMyDocuments().subscribe({
      next: (docs) => this.documents.set(docs)
    });
  }

  isAdmin(): boolean {
    return this.authService.hasRole('ADMIN');
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.setStatus('Only PDF files are accepted.', 'error');
      input.value = '';
      return;
    }

    this.uploading.set(true);
    this.setStatus('Uploading document…', 'info');

    this.documentService.uploadDocument(file).subscribe({
      next: (doc) => {
        this.setStatus('Document uploaded. Indexing in progress...', 'info');
        this.loadDocuments();
        this.indexDoc(doc.id);
        input.value = '';
      },
      error: (err) => {
        this.uploading.set(false);
        this.setStatus(err.error?.message || 'Upload failed. Please try again.', 'error');
        input.value = '';
      }
    });
  }

  indexDoc(id: string): void {
    this.documentService.indexDocument(id).subscribe({
      next: (doc) => {
        this.uploading.set(false);
        this.setStatus(
          `Document indexed successfully (${doc.chunkCount ?? 0} chunks).`,
          'success'
        );
        this.loadDocuments();
      },
      error: (err) => {
        this.uploading.set(false);
        this.setStatus(err.error?.message || 'Indexing failed.', 'error');
        this.loadDocuments();
      }
    });
  }

  reindexDoc(id: string): void {
    this.documentService.reindexDocument(id).subscribe({
      next: () => this.loadDocuments(),
      error: (err) => this.setStatus(err.error?.message || 'Re-indexing failed.', 'error')
    });
  }

  deleteDoc(id: string): void {
    this.documentService.deleteDocument(id).subscribe({
      next: () => this.loadDocuments(),
      error: (err) => this.setStatus(err.error?.message || 'Delete failed.', 'error')
    });
  }

  private setStatus(message: string, kind: 'info' | 'success' | 'error'): void {
    this.statusMessage.set(message);
    this.statusKind.set(kind);
  }
}
