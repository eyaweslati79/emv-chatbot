import { Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ChatService } from '../../core/services/chat.service';
import { ConversationService } from '../../core/services/conversation.service';
import { DocumentService } from '../../core/services/document.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { Message } from '../../core/models/message.model';
import { DocumentDto } from '../../core/models/document.model';
import { FeedbackCategory } from '../../core/models/feedback.model';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="chat-container">
      <!-- Document bar: upload / pick the document questions are answered from -->
      <div class="doc-bar">
        <div class="doc-current" *ngIf="selectedDoc() as doc; else noDoc">
          <span class="doc-icon">📄</span>
          <div class="doc-meta">
            <div class="doc-name">{{ doc.title }}</div>
            <div class="doc-sub">
              <span class="status-pill" [ngClass]="'s-' + doc.status.toLowerCase()">{{ doc.status }}</span>
              <span *ngIf="doc.chunkCount">{{ doc.chunkCount }} chunks</span>
              <span *ngIf="doc.originalFileName">{{ doc.originalFileName }}</span>
            </div>
          </div>
          <button class="link-btn" (click)="clearSelection()">Change document</button>
        </div>

        <ng-template #noDoc>
          <div class="doc-empty">
            <span class="doc-icon">📄</span>
            <span>Upload a technical PDF document to start.</span>
          </div>
        </ng-template>

        <div class="doc-actions">
          <label class="upload-btn" [class.disabled]="uploading()">
            <input type="file" accept="application/pdf,.pdf" (change)="onFileSelected($event)" hidden />
            {{ uploading() ? 'Uploading…' : '⬆ Upload PDF' }}
          </label>
          <select
            *ngIf="documents().length > 0"
            class="doc-select"
            [ngModel]="selectedDocId()"
            (ngModelChange)="selectDocument($event)">
            <option value="">Select a document…</option>
            <option *ngFor="let d of documents()" [value]="d.id">
              {{ d.title }} ({{ d.status }})
            </option>
          </select>
        </div>
      </div>

      <!-- Status banner -->
      <div class="banner" *ngIf="statusMessage()" [ngClass]="statusKind()">
        <span>{{ statusMessage() }}</span>
        <button class="banner-close" (click)="statusMessage.set('')">✕</button>
      </div>

      <!-- Messages -->
      <div class="messages-area">
        <div *ngIf="messages().length === 0" class="welcome-banner">
          <div class="banner-icon">🤖</div>
          <h3>Ask a question about your document</h3>
          <p>
            Answers are copied word for word from the PDF you uploaded, with the
            page and section they came from.
          </p>
        </div>

        <div *ngFor="let msg of messages()" class="message-row" [class.user-row]="msg.role === 'USER'">
          <div class="avatar" [class.bot-avatar]="msg.role === 'ASSISTANT'">
            {{ msg.role === 'USER' ? '👤' : '🤖' }}
          </div>

          <div class="message-bubble" [class.bot-bubble]="msg.role === 'ASSISTANT'">
            <div class="sender-name">{{ msg.role === 'USER' ? 'You' : 'EMV AI Assistant' }}</div>
            <!-- Table rows are rendered in a monospace block so their columns
                 line up; prose stays in the normal font. -->
            <div class="message-content">
              <ng-container *ngFor="let part of renderParts(msg.content)">
                <pre *ngIf="part.isTable" class="table-block">{{ part.text }}</pre>
                <span *ngIf="!part.isTable" class="prose">{{ part.text }}</span>
              </ng-container>
            </div>

            <!-- Source cards -->
            <div *ngIf="msg.citations && msg.citations.length > 0" class="citations-container">
              <div class="citations-header">📚 Sources</div>
              <div *ngFor="let cite of msg.citations" class="citation-card">
                <div class="citation-title">{{ cite.documentTitle }}</div>
                <div class="citation-meta">
                  <span class="badge" *ngIf="cite.originalFileName">{{ cite.originalFileName }}</span>
                  <span *ngIf="cite.section">Section: {{ cite.section }}</span>
                  <!-- The document's own page number is what a reader cites;
                       the PDF index differs because of front matter, so both
                       are shown to make the passage findable either way. -->
                  <span *ngIf="cite.printedPage">Page: {{ cite.printedPage }}</span>
                  <span class="pdf-page">PDF page: {{ cite.page }}</span>
                  <!-- No similarity score: the passage is copied verbatim, so a
                       percentage would read as "this answer is only 80% right"
                       when the text is in fact identical to the PDF. -->
                  <span class="exact">Exact quote from the document</span>
                </div>
                <blockquote class="citation-excerpt">"{{ cite.excerpt }}"</blockquote>
              </div>
            </div>

            <!-- Feedback -->
            <div *ngIf="msg.role === 'ASSISTANT'" class="feedback-actions">
              <button
                class="feedback-btn"
                [class.active]="feedbackMap[msg.id] && feedbackMap[msg.id].liked === true"
                (click)="openFeedbackModal(msg.id, true)">
                👍 Helpful
              </button>
              <button
                class="feedback-btn"
                [class.active]="feedbackMap[msg.id] && feedbackMap[msg.id].liked === false"
                (click)="openFeedbackModal(msg.id, false)">
                👎 Incomplete / Incorrect
              </button>

              <span *ngIf="feedbackMap[msg.id]" class="feedback-status">
                ✓ Feedback saved ({{ feedbackMap[msg.id].category || 'Thanks' }})
              </span>
            </div>
          </div>
        </div>

        <div *ngIf="sending" class="message-row">
          <div class="avatar bot-avatar">🤖</div>
          <div class="message-bubble bot-bubble typing-bubble">
            <span class="dot"></span><span class="dot"></span><span class="dot"></span>
          </div>
        </div>
      </div>

      <!-- Input -->
      <div class="input-bar">
        <input
          type="text"
          [(ngModel)]="questionText"
          (keyup.enter)="sendQuestion()"
          [placeholder]="inputPlaceholder()"
          class="chat-input"
          [disabled]="!canAsk()"
        />
        <button class="btn-send" (click)="sendQuestion()" [disabled]="!canAsk() || !questionText.trim()">
          Send ➔
        </button>
      </div>
      <div class="input-hint" *ngIf="!canAsk()">
        Please upload a document before asking a question.
      </div>

      <!-- Feedback modal -->
      <div *ngIf="modalMsgId" class="modal-backdrop">
        <div class="modal-card">
          <h3>Feedback form</h3>
          <p>Help us improve the accuracy of RAG answers.</p>

          <div class="form-group">
            <label>Feedback category:</label>
            <select [(ngModel)]="modalCategory" class="modal-select">
              <option value="USEFUL">Helpful answer</option>
              <option value="INCORRECT">Incorrect information</option>
              <option value="INCOMPLETE">Incomplete answer</option>
              <option value="MISSING_SOURCE">Missing source</option>
              <option value="WRONG_SOURCE">Wrong source</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div class="form-group">
            <label>Optional comment:</label>
            <textarea
              [(ngModel)]="modalComment"
              rows="3"
              placeholder="Add any details..."
              class="modal-textarea">
            </textarea>
          </div>

          <div class="modal-actions">
            <button class="btn btn-secondary" (click)="closeFeedbackModal()">Cancel</button>
            <button class="btn btn-primary" (click)="submitFeedback()">Send feedback</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .chat-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #0f172a;
      border-radius: 0.75rem;
      border: 1px solid #334155;
      overflow: hidden;
    }

    /* ---------- Document bar ---------- */
    .doc-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 0.85rem 1.5rem;
      background: #1e293b;
      border-bottom: 1px solid #334155;
    }

    .doc-current, .doc-empty {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
    }

    .doc-empty { color: #94a3b8; font-size: 0.9rem; }
    .doc-icon { font-size: 1.25rem; }
    .doc-meta { min-width: 0; }
    .doc-name { font-weight: 600; color: #f8fafc; font-size: 0.95rem; }

    .doc-sub {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      flex-wrap: wrap;
      font-size: 0.75rem;
      color: #94a3b8;
      margin-top: 0.15rem;
    }

    .status-pill {
      padding: 0.1rem 0.5rem;
      border-radius: 9999px;
      font-weight: 700;
      font-size: 0.7rem;
    }

    .s-indexed { background: #166534; color: #86efac; }
    .s-uploaded { background: #78350f; color: #fcd34d; }
    .s-processing { background: #1e3a8a; color: #93c5fd; }
    .s-failed { background: #991b1b; color: #fca5a5; }

    .doc-actions { display: flex; align-items: center; gap: 0.5rem; }

    .upload-btn {
      background: #38bdf8;
      color: #0f172a;
      font-weight: 700;
      font-size: 0.8rem;
      padding: 0.45rem 0.9rem;
      border-radius: 0.375rem;
      cursor: pointer;
      white-space: nowrap;
    }

    .upload-btn.disabled { opacity: 0.6; pointer-events: none; }

    .doc-select {
      background: #0f172a;
      border: 1px solid #334155;
      color: #cbd5e1;
      padding: 0.4rem 0.6rem;
      border-radius: 0.375rem;
      font-size: 0.8rem;
      max-width: 240px;
    }

    .link-btn {
      background: none;
      border: none;
      color: #38bdf8;
      font-size: 0.8rem;
      cursor: pointer;
      text-decoration: underline;
      white-space: nowrap;
    }

    /* ---------- Banner ---------- */
    .banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.6rem 1.5rem;
      font-size: 0.85rem;
    }

    .banner.info { background: rgba(56, 189, 248, 0.15); color: #7dd3fc; }
    .banner.success { background: rgba(74, 222, 128, 0.15); color: #86efac; }
    .banner.error { background: rgba(248, 113, 113, 0.15); color: #fca5a5; }

    .banner-close { background: none; border: none; color: inherit; cursor: pointer; }

    /* ---------- Messages ---------- */
    .messages-area {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .welcome-banner { margin: auto; text-align: center; color: #94a3b8; max-width: 460px; }
    .banner-icon { font-size: 2.5rem; }
    .welcome-banner h3 { color: #f8fafc; margin: 0.75rem 0 0.35rem; }
    .welcome-banner p { font-size: 0.9rem; margin: 0; }

    .message-row { display: flex; gap: 0.75rem; align-items: flex-start; }
    .user-row { flex-direction: row-reverse; }

    .avatar {
      width: 2rem;
      height: 2rem;
      flex-shrink: 0;
      border-radius: 9999px;
      background: #6366f1;
      display: grid;
      place-items: center;
    }

    .bot-avatar { background: #0ea5e9; }

    .message-bubble {
      background: #4f46e5;
      color: white;
      padding: 0.85rem 1rem;
      border-radius: 0.75rem;
      max-width: 78%;
    }

    .bot-bubble { background: #1e293b; border: 1px solid #334155; color: #e2e8f0; }

    .sender-name { font-size: 0.7rem; opacity: 0.7; margin-bottom: 0.25rem; font-weight: 600; }
    .message-content { font-size: 0.92rem; line-height: 1.55; }
    .prose { white-space: pre-wrap; word-wrap: break-word; }

    .table-block {
      margin: 0.5rem 0;
      padding: 0.6rem 0.75rem;
      background: #0b1220;
      border: 1px solid #334155;
      border-radius: 0.4rem;
      overflow-x: auto;
      font-family: 'JetBrains Mono', ui-monospace, 'SF Mono', Consolas, monospace;
      font-size: 0.76rem;
      line-height: 1.5;
      white-space: pre;
      color: #cbd5e1;
    }

    /* ---------- Citations ---------- */
    .citations-container { margin-top: 0.85rem; border-top: 1px solid #334155; padding-top: 0.75rem; }

    .citations-header { font-size: 0.75rem; color: #38bdf8; font-weight: 700; margin-bottom: 0.5rem; }

    .citation-card {
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 0.5rem;
      padding: 0.7rem 0.85rem;
      margin-bottom: 0.5rem;
    }

    .citation-title { font-size: 0.85rem; font-weight: 600; color: #f8fafc; }

    .citation-meta {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
      font-size: 0.7rem;
      color: #94a3b8;
      margin-top: 0.3rem;
    }

    .badge { background: #334155; color: #cbd5e1; padding: 0.1rem 0.45rem; border-radius: 0.25rem; }
    .exact { color: #4ade80; font-weight: 600; }
    .pdf-page { opacity: 0.65; }

    .citation-excerpt {
      margin: 0.5rem 0 0;
      padding-left: 0.6rem;
      border-left: 2px solid #38bdf8;
      font-size: 0.78rem;
      color: #cbd5e1;
      font-style: italic;
    }

    /* ---------- Feedback ---------- */
    .feedback-actions { display: flex; gap: 0.5rem; align-items: center; margin-top: 0.75rem; flex-wrap: wrap; }

    .feedback-btn {
      background: #0f172a;
      border: 1px solid #334155;
      color: #94a3b8;
      font-size: 0.72rem;
      padding: 0.25rem 0.6rem;
      border-radius: 0.375rem;
      cursor: pointer;
    }

    .feedback-btn.active { border-color: #38bdf8; color: #38bdf8; }
    .feedback-status { font-size: 0.72rem; color: #4ade80; }

    /* ---------- Typing ---------- */
    .typing-bubble { display: flex; gap: 0.25rem; padding: 1rem; }

    .dot {
      width: 0.45rem;
      height: 0.45rem;
      background: #38bdf8;
      border-radius: 9999px;
      animation: bounce 1.3s infinite;
    }

    .dot:nth-child(2) { animation-delay: 0.15s; }
    .dot:nth-child(3) { animation-delay: 0.3s; }

    @keyframes bounce {
      0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
      30% { transform: translateY(-0.3rem); opacity: 1; }
    }

    /* ---------- Input ---------- */
    .input-bar {
      display: flex;
      gap: 0.75rem;
      padding: 1rem 1.5rem;
      background: #1e293b;
      border-top: 1px solid #334155;
    }

    .chat-input {
      flex: 1;
      background: #0f172a;
      border: 1px solid #334155;
      color: white;
      padding: 0.75rem 1rem;
      border-radius: 0.5rem;
      font-size: 0.9rem;
      outline: none;
    }

    .chat-input:disabled { opacity: 0.5; cursor: not-allowed; }

    .btn-send {
      background: linear-gradient(135deg, #3b82f6, #6366f1);
      color: white;
      border: none;
      padding: 0.75rem 1.35rem;
      border-radius: 0.5rem;
      font-weight: 600;
      cursor: pointer;
    }

    .btn-send:disabled { opacity: 0.5; cursor: not-allowed; }

    .input-hint {
      padding: 0 1.5rem 0.85rem;
      background: #1e293b;
      color: #fcd34d;
      font-size: 0.78rem;
    }

    /* ---------- Modal ---------- */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.8);
      display: grid;
      place-items: center;
      z-index: 100;
      padding: 1rem;
    }

    .modal-card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 0.75rem;
      padding: 1.5rem;
      width: 100%;
      max-width: 460px;
    }

    .modal-card h3 { margin: 0; color: #f8fafc; }
    .modal-card > p { color: #94a3b8; font-size: 0.85rem; margin: 0.35rem 0 1.25rem; }

    .form-group { margin-bottom: 1rem; }
    .form-group label { display: block; font-size: 0.8rem; color: #cbd5e1; margin-bottom: 0.35rem; }

    .modal-select, .modal-textarea {
      width: 100%;
      background: #0f172a;
      border: 1px solid #334155;
      color: white;
      padding: 0.6rem;
      border-radius: 0.375rem;
      box-sizing: border-box;
      font-size: 0.85rem;
    }

    .modal-actions { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem; }

    .btn { padding: 0.5rem 1rem; border-radius: 0.375rem; border: none; cursor: pointer; font-weight: 600; }
    .btn-secondary { background: #334155; color: white; }
    .btn-primary { background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; }
  `]
})
export class ChatComponent implements OnInit {
  messages = signal<Message[]>([]);
  documents = signal<DocumentDto[]>([]);
  selectedDocId = signal<string>('');
  uploading = signal(false);
  statusMessage = signal('');
  statusKind = signal<'info' | 'success' | 'error'>('info');

  questionText = '';
  sending = false;
  conversationId: string | null = null;
  feedbackMap: Record<string, { liked: boolean; category?: string }> = {};

  modalMsgId: string | null = null;
  modalLiked = true;
  modalCategory: FeedbackCategory = 'USEFUL';
  modalComment = '';

  selectedDoc = computed(() =>
    this.documents().find((d) => d.id === this.selectedDocId()) ?? null
  );

  /** A question can only be asked against a document that is fully indexed. */
  canAsk = computed(() => this.selectedDoc()?.status === 'INDEXED' && !this.sending);

  constructor(
    private chatService: ChatService,
    private conversationService: ConversationService,
    private documentService: DocumentService,
    private feedbackService: FeedbackService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.loadDocuments();
    this.route.queryParams.subscribe((params) => {
      this.conversationId = params['conversationId'] || null;
      if (this.conversationId) {
        this.loadMessages(this.conversationId);
      } else {
        this.messages.set([]);
      }
    });
  }

  inputPlaceholder(): string {
    if (!this.selectedDoc()) return 'Upload a document to start asking questions…';
    if (this.selectedDoc()!.status !== 'INDEXED') return 'Waiting for indexing to finish…';
    return 'Ask a question about this document…';
  }

  loadDocuments(): void {
    this.documentService.getMyDocuments().subscribe({
      next: (docs) => {
        this.documents.set(docs);
        // Keep the user on a working document: auto-select the most recent
        // indexed one when nothing is chosen yet.
        if (!this.selectedDocId()) {
          const ready = docs.find((d) => d.status === 'INDEXED');
          if (ready) this.selectedDocId.set(ready.id);
        }
      }
    });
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
        this.selectedDocId.set(doc.id);
        this.loadDocuments();
        this.indexDocument(doc.id);
        input.value = '';
      },
      error: (err) => {
        this.uploading.set(false);
        this.setStatus(err.error?.message || 'Upload failed. Please try again.', 'error');
        input.value = '';
      }
    });
  }

  private indexDocument(id: string): void {
    this.documentService.indexDocument(id).subscribe({
      next: (doc) => {
        this.uploading.set(false);
        this.documents.update((docs) => docs.map((d) => (d.id === doc.id ? doc : d)));
        this.setStatus(
          `Document indexed successfully (${doc.chunkCount ?? 0} chunks). You can now ask questions.`,
          'success'
        );
      },
      error: (err) => {
        this.uploading.set(false);
        this.setStatus(err.error?.message || 'Indexing failed. Please try again.', 'error');
        this.loadDocuments();
      }
    });
  }

  selectDocument(id: string): void {
    this.selectedDocId.set(id);
    const doc = this.selectedDoc();
    if (doc && doc.status !== 'INDEXED') {
      this.setStatus(`"${doc.title}" is not indexed yet (${doc.status}).`, 'info');
    } else {
      this.statusMessage.set('');
    }
  }

  clearSelection(): void {
    this.selectedDocId.set('');
    this.statusMessage.set('');
  }

  private setStatus(message: string, kind: 'info' | 'success' | 'error'): void {
    this.statusMessage.set(message);
    this.statusKind.set(kind);
  }

  /**
   * Split an answer into prose and table blocks.
   *
   * The AI service marks reconstructed table rows with a leading "| " so
   * their columns can be shown aligned; folding them into the paragraph is
   * what made a table unreadable.
   */
  renderParts(content: string): { isTable: boolean; text: string }[] {
    const parts: { isTable: boolean; text: string }[] = [];
    let buffer: string[] = [];
    let bufferIsTable = false;

    const flush = () => {
      if (buffer.length === 0) return;
      parts.push({ isTable: bufferIsTable, text: buffer.join('\n') });
      buffer = [];
    };

    for (const line of content.split('\n')) {
      const isTable = line.trimStart().startsWith('| ');
      if (isTable !== bufferIsTable) {
        flush();
        bufferIsTable = isTable;
      }
      buffer.push(line);
    }
    flush();

    return parts;
  }

  loadMessages(convId: string): void {
    this.conversationService.getMessages(convId).subscribe({
      next: (msgs) => this.messages.set(msgs)
    });
  }

  sendQuestion(): void {
    if (!this.questionText.trim() || this.sending || !this.canAsk()) return;

    const q = this.questionText.trim();
    this.questionText = '';
    this.sending = true;

    if (!this.conversationId) {
      this.conversationService.createConversation({ title: q.substring(0, 30) }).subscribe({
        next: (conv) => {
          this.conversationId = conv.id;
          this.executeAsk(q);
        },
        // Without this, a failed create (e.g. expired token -> 403) would
        // leave `sending` true forever: the typing indicator never clears
        // and sendQuestion()'s guard blocks every later attempt.
        error: () => {
          this.sending = false;
          this.questionText = q;
          this.setStatus('Could not start a conversation. Please sign in again.', 'error');
        }
      });
    } else {
      this.executeAsk(q);
    }
  }

  private executeAsk(question: string): void {
    const documentId = this.selectedDocId();
    if (!this.conversationId || !documentId) {
      this.sending = false;
      return;
    }

    this.messages.update((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        conversationId: this.conversationId!,
        role: 'USER',
        content: question,
        createdAt: new Date().toISOString()
      }
    ]);

    this.chatService.ask({ conversationId: this.conversationId, question, documentId }).subscribe({
      next: (res) => {
        this.sending = false;
        this.messages.update((prev) => [
          ...prev,
          {
            id: res.messageId,
            conversationId: this.conversationId!,
            role: 'ASSISTANT',
            content: res.answer,
            citations: res.citations,
            createdAt: new Date().toISOString()
          }
        ]);
      },
      error: (err) => {
        this.sending = false;
        this.setStatus(err.error?.message || 'The assistant could not answer. Please try again.', 'error');
      }
    });
  }

  openFeedbackModal(msgId: string, liked: boolean): void {
    this.modalMsgId = msgId;
    this.modalLiked = liked;
    this.modalCategory = liked ? 'USEFUL' : 'INCORRECT';
    this.modalComment = '';
  }

  closeFeedbackModal(): void {
    this.modalMsgId = null;
  }

  submitFeedback(): void {
    if (!this.modalMsgId) return;
    const msgId = this.modalMsgId;

    this.feedbackService
      .submitFeedback(msgId, {
        liked: this.modalLiked,
        category: this.modalCategory,
        comment: this.modalComment || undefined
      })
      .subscribe({
        next: () => {
          this.feedbackMap[msgId] = { liked: this.modalLiked, category: this.modalCategory };
          this.closeFeedbackModal();
        },
        error: () => this.closeFeedbackModal()
      });
  }
}
