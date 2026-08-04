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
          <h2>Gestion Documentaire EMV</h2>
          <p>Consultez et gérez les spécifications techniques de la base de connaissances</p>
        </div>

        <button *ngIf="isAdmin()" class="btn btn-primary" (click)="openUploadModal()">
          + Déposer un document
        </button>
      </div>

      <!-- Filters -->
      <div class="filter-bar">
        <div class="filter-group">
          <label>Livre EMV :</label>
          <select [(ngModel)]="filterBook" (change)="loadDocuments()" class="select-input">
            <option value="">Tous les livres</option>
            <option value="Book 2">EMV Book 2 - Security & Key Management</option>
            <option value="Book 3">EMV Book 3 - Application Specification</option>
          </select>
        </div>

        <div class="filter-group">
          <label>Technologie :</label>
          <select [(ngModel)]="filterTech" (change)="loadDocuments()" class="select-input">
            <option value="">Toutes technologies</option>
            <option value="contact">Contact</option>
            <option value="contactless">Contactless (Sans Contact)</option>
          </select>
        </div>
      </div>

      <!-- Table / Cards -->
      <div class="table-card">
        <table class="docs-table">
          <thead>
            <tr>
              <th>Document</th>
              <th>Livre</th>
              <th>Technologie</th>
              <th>Version</th>
              <th>Statut</th>
              <th>Chunks</th>
              <th *ngIf="isAdmin()">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let doc of documents()">
              <td>
                <div class="doc-title">{{ doc.title }}</div>
                <div class="doc-file">{{ doc.fileName || 'Fichier PDF' }}</div>
              </td>
              <td><span class="badge">{{ doc.book }}</span></td>
              <td>{{ doc.technology || 'N/A' }}</td>
              <td>{{ doc.version || '4.3' }}</td>
              <td>
                <span class="status-pill" [ngClass]="'status-' + doc.status.toLowerCase()">
                  {{ doc.status }}
                </span>
              </td>
              <td>{{ doc.chunkCount ?? '-' }}</td>
              <td *ngIf="isAdmin()" class="action-cell">
                <button
                  *ngIf="doc.status === 'UPLOADED' || doc.status === 'FAILED'"
                  class="btn-action btn-index"
                  (click)="indexDoc(doc.id)"
                  title="Simuler l'indexation RAG">
                  ⚡ Indexer
                </button>
                <button
                  *ngIf="doc.status === 'INDEXED'"
                  class="btn-action btn-reindex"
                  (click)="reindexDoc(doc.id)"
                  title="Ré-indexer">
                  🔄 Re-indexer
                </button>
                <button class="btn-action btn-delete" (click)="deleteDoc(doc.id)" title="Supprimer">
                  🗑️
                </button>
              </td>
            </tr>

            <tr *ngIf="documents().length === 0">
              <td colspan="7" class="empty-row">Aucun document disponible.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Upload Modal (Admin only) -->
      <div *ngIf="showUploadModal" class="modal-backdrop">
        <div class="modal-card">
          <h3>Déposer un document EMV (Métadonnées)</h3>
          <p>En Sprint 01, l'indexation est simulée (la vraie extraction PDF sera en Sprint 02).</p>

          <form (ngSubmit)="submitUpload()">
            <div class="form-group">
              <label>Titre du document :</label>
              <input type="text" [(ngModel)]="newDocTitle" name="title" required class="modal-input" placeholder="ex: EMV Book 2 Security" />
            </div>

            <div class="form-group">
              <label>Livre EMV :</label>
              <select [(ngModel)]="newDocBook" name="book" class="modal-input">
                <option value="Book 2">Book 2 - Security & Key Management</option>
                <option value="Book 3">Book 3 - Application Specification</option>
              </select>
            </div>

            <div class="form-group">
              <label>Technologie :</label>
              <select [(ngModel)]="newDocTech" name="tech" class="modal-input">
                <option value="contact">Contact</option>
                <option value="contactless">Contactless</option>
              </select>
            </div>

            <div class="form-group">
              <label>Version :</label>
              <input type="text" [(ngModel)]="newDocVersion" name="version" class="modal-input" placeholder="v4.3c" />
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-secondary" (click)="closeUploadModal()">Annuler</button>
              <button type="submit" class="btn btn-primary">Déposer</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .docs-container {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .docs-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .docs-header h2 {
      margin: 0;
      font-size: 1.5rem;
      color: #f8fafc;
    }

    .docs-header p {
      margin: 0.25rem 0 0 0;
      color: #94a3b8;
      font-size: 0.9rem;
    }

    .filter-bar {
      display: flex;
      gap: 1.5rem;
      background: #1e293b;
      padding: 1rem;
      border-radius: 0.5rem;
      border: 1px solid #334155;
    }

    .filter-group {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .filter-group label {
      font-size: 0.85rem;
      color: #cbd5e1;
    }

    .select-input {
      background: #0f172a;
      border: 1px solid #334155;
      color: white;
      padding: 0.5rem 0.75rem;
      border-radius: 0.375rem;
      font-size: 0.85rem;
    }

    .table-card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 0.75rem;
      overflow: hidden;
    }

    .docs-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.9rem;
    }

    .docs-table th {
      background: #0f172a;
      padding: 0.85rem 1rem;
      color: #94a3b8;
      font-weight: 600;
      border-bottom: 1px solid #334155;
    }

    .docs-table td {
      padding: 0.85rem 1rem;
      border-bottom: 1px solid #334155;
      color: #e2e8f0;
    }

    .doc-title {
      font-weight: 600;
      color: #38bdf8;
    }

    .doc-file {
      font-size: 0.75rem;
      color: #94a3b8;
    }

    .badge {
      background: #334155;
      color: #e2e8f0;
      padding: 0.2rem 0.5rem;
      border-radius: 0.25rem;
      font-size: 0.75rem;
    }

    .status-pill {
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 700;
    }

    .status-uploaded { background: #854d0e; color: #fef08a; }
    .status-processing { background: #1e40af; color: #93c5fd; }
    .status-indexed { background: #166534; color: #86efac; }
    .status-failed { background: #991b1b; color: #fca5a5; }

    .action-cell {
      display: flex;
      gap: 0.5rem;
    }

    .btn-action {
      border: none;
      padding: 0.35rem 0.65rem;
      border-radius: 0.375rem;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }

    .btn-index { background: #0284c7; color: white; }
    .btn-reindex { background: #4f46e5; color: white; }
    .btn-delete { background: #dc2626; color: white; }

    .empty-row {
      text-align: center;
      color: #64748b;
      padding: 2rem;
    }

    .btn-primary {
      background: linear-gradient(135deg, #3b82f6, #6366f1);
      color: white;
      border: none;
      padding: 0.6rem 1.25rem;
      border-radius: 0.5rem;
      font-weight: 600;
      cursor: pointer;
    }

    .modal-backdrop {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
    }

    .modal-card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 1rem;
      padding: 2rem;
      width: 90%;
      max-width: 480px;
      color: white;
    }

    .modal-input {
      width: 100%;
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 0.5rem;
      padding: 0.6rem;
      color: white;
      margin-top: 0.35rem;
      box-sizing: border-box;
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }

    .btn-secondary {
      background: #334155;
      border: none;
      color: white;
      padding: 0.5rem 1rem;
      border-radius: 0.375rem;
      cursor: pointer;
    }
  `]
})
export class DocumentsComponent implements OnInit {
  documents = signal<DocumentDto[]>([]);
  filterBook = '';
  filterTech = '';

  // Upload modal
  showUploadModal = false;
  newDocTitle = '';
  newDocBook = 'Book 2';
  newDocTech = 'contact';
  newDocVersion = 'v4.3';

  constructor(
    private documentService: DocumentService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadDocuments();
  }

  loadDocuments(): void {
    this.documentService
      .getDocuments(this.filterTech || undefined, this.filterBook || undefined)
      .subscribe({
        next: (docs) => this.documents.set(docs)
      });
  }

  isAdmin(): boolean {
    return this.authService.hasRole('ADMIN');
  }

  openUploadModal(): void {
    this.showUploadModal = true;
  }

  closeUploadModal(): void {
    this.showUploadModal = false;
  }

  submitUpload(): void {
    if (!this.newDocTitle) return;
    this.documentService
      .uploadDocument({
        title: this.newDocTitle,
        book: this.newDocBook,
        technology: this.newDocTech,
        version: this.newDocVersion,
        fileName: `${this.newDocTitle.toLowerCase().replace(/\s+/g, '-')}.pdf`,
        fileSizeBytes: 2048500
      })
      .subscribe({
        next: () => {
          this.closeUploadModal();
          this.loadDocuments();
        }
      });
  }

  indexDoc(id: string): void {
    this.documentService.indexDocument(id).subscribe({
      next: () => this.loadDocuments()
    });
  }

  reindexDoc(id: string): void {
    this.documentService.reindexDocument(id).subscribe({
      next: () => this.loadDocuments()
    });
  }

  deleteDoc(id: string): void {
    this.documentService.deleteDocument(id).subscribe({
      next: () => this.loadDocuments()
    });
  }
}
