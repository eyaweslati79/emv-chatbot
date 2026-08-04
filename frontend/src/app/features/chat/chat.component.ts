import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ChatService } from '../../core/services/chat.service';
import { ConversationService } from '../../core/services/conversation.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { Message } from '../../core/models/message.model';
import { FeedbackCategory } from '../../core/models/feedback.model';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="chat-container">
      <!-- Book Filter Header -->
      <div class="chat-header">
        <div class="filter-group">
          <label>Filtre Manuel EMV :</label>
          <div class="pill-options">
            <button
              class="pill-btn"
              [class.active]="selectedBook === ''"
              (click)="selectedBook = ''">
              Tous les livres
            </button>
            <button
              class="pill-btn"
              [class.active]="selectedBook === 'Book 2'"
              (click)="selectedBook = 'Book 2'">
              EMV Book 2 (Sécurité)
            </button>
            <button
              class="pill-btn"
              [class.active]="selectedBook === 'Book 3'"
              (click)="selectedBook = 'Book 3'">
              EMV Book 3 (Spécifications)
            </button>
          </div>
        </div>
      </div>

      <!-- Messages Stream -->
      <div class="messages-area">
        <div *ngIf="messages().length === 0" class="welcome-banner">
          <div class="banner-icon">🤖</div>
          <h3>Posez une question technique EMV</h3>
          <p>Exemple: "Qu'est-ce que la Static Data Authentication (SDA) ?" ou "Comment fonctionne l'AC ?"</p>
        </div>

        <div *ngFor="let msg of messages()" class="message-row" [class.user-row]="msg.role === 'USER'">
          <div class="avatar" [class.bot-avatar]="msg.role === 'ASSISTANT'">
            {{ msg.role === 'USER' ? '👤' : '🤖' }}
          </div>

          <div class="message-bubble" [class.bot-bubble]="msg.role === 'ASSISTANT'">
            <div class="sender-name">{{ msg.role === 'USER' ? 'Vous' : 'EMV AI Assistant' }}</div>
            <div class="message-content">{{ msg.content }}</div>

            <!-- Citations -->
            <div *ngIf="msg.citations && msg.citations.length > 0" class="citations-container">
              <div class="citations-header">📚 Sources citées (EMV Doc)</div>
              <div *ngFor="let cite of msg.citations" class="citation-card">
                <div class="citation-title">{{ cite.documentTitle }}</div>
                <div class="citation-meta">
                  <span class="badge">{{ cite.book }}</span>
                  <span>Section: {{ cite.section }}</span>
                  <span>Page: {{ cite.page }}</span>
                  <span class="score">Pertinence: {{ (cite.score * 100).toFixed(0) }}%</span>
                </div>
                <blockquote class="citation-excerpt">"{{ cite.excerpt }}"</blockquote>
              </div>
            </div>

            <!-- Feedback Buttons (Assistant messages only) -->
            <div *ngIf="msg.role === 'ASSISTANT'" class="feedback-actions">
              <button
                class="feedback-btn"
                [class.active]="feedbackMap[msg.id] && feedbackMap[msg.id].liked === true"
                (click)="openFeedbackModal(msg.id, true)">
                👍 Utile
              </button>
              <button
                class="feedback-btn"
                [class.active]="feedbackMap[msg.id] && feedbackMap[msg.id].liked === false"
                (click)="openFeedbackModal(msg.id, false)">
                👎 Incomplet / Incorrect
              </button>

              <span *ngIf="feedbackMap[msg.id]" class="feedback-status">
                ✓ Feedback enregistré ({{ feedbackMap[msg.id].category || 'Merci' }})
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

      <!-- Input Bar -->
      <div class="input-bar">
        <input
          type="text"
          [(ngModel)]="questionText"
          (keyup.enter)="sendQuestion()"
          placeholder="Posez votre question sur la norme EMV (ex: SDA, DDA, CDA, ARQC)..."
          class="chat-input"
          [disabled]="sending"
        />
        <button class="btn-send" (click)="sendQuestion()" [disabled]="sending || !questionText.trim()">
          Envoyer ➔
        </button>
      </div>

      <!-- Feedback Modal -->
      <div *ngIf="modalMsgId" class="modal-backdrop">
        <div class="modal-card">
          <h3>Formulaire de retour d'expérience</h3>
          <p>Aidez-nous à améliorer la précision des réponses RAG.</p>

          <div class="form-group">
            <label>Catégorie de retour :</label>
            <select [(ngModel)]="modalCategory" class="modal-select">
              <option value="USEFUL">Réponse Utile</option>
              <option value="INCORRECT">Information Incorrecte</option>
              <option value="INCOMPLETE">Réponse Incomplète</option>
              <option value="MISSING_SOURCE">Source Manquante</option>
              <option value="WRONG_SOURCE">Mauvaise Source</option>
              <option value="OTHER">Autre</option>
            </select>
          </div>

          <div class="form-group">
            <label>Commentaire optionnel :</label>
            <textarea
              [(ngModel)]="modalComment"
              rows="3"
              placeholder="Précisez votre remarque..."
              class="modal-textarea">
            </textarea>
          </div>

          <div class="modal-actions">
            <button class="btn btn-secondary" (click)="closeFeedbackModal()">Annuler</button>
            <button class="btn btn-primary" (click)="submitFeedback()">Envoyer le retour</button>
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

    .chat-header {
      padding: 1rem 1.5rem;
      background: #1e293b;
      border-bottom: 1px solid #334155;
    }

    .filter-group {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .filter-group label {
      font-size: 0.85rem;
      color: #94a3b8;
      font-weight: 500;
    }

    .pill-options {
      display: flex;
      gap: 0.5rem;
    }

    .pill-btn {
      background: #0f172a;
      border: 1px solid #334155;
      color: #cbd5e1;
      padding: 0.35rem 0.85rem;
      border-radius: 9999px;
      font-size: 0.8rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .pill-btn.active {
      background: #38bdf8;
      color: #0f172a;
      font-weight: 700;
      border-color: #38bdf8;
    }

    .messages-area {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .welcome-banner {
      text-align: center;
      margin: auto;
      padding: 2.5rem;
      background: rgba(30, 41, 59, 0.5);
      border-radius: 1rem;
      border: 1px dashed #334155;
      max-width: 500px;
    }

    .banner-icon {
      font-size: 3rem;
      margin-bottom: 1rem;
    }

    .message-row {
      display: flex;
      gap: 1rem;
      max-width: 85%;
    }

    .message-row.user-row {
      margin-left: auto;
      flex-direction: row-reverse;
    }

    .avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #334155;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .bot-avatar {
      background: linear-gradient(135deg, #0284c7, #6366f1);
    }

    .message-bubble {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 0.75rem;
      padding: 1rem 1.25rem;
      color: #e2e8f0;
    }

    .user-row .message-bubble {
      background: linear-gradient(135deg, #2563eb, #4f46e5);
      color: white;
      border: none;
    }

    .sender-name {
      font-size: 0.75rem;
      color: #94a3b8;
      margin-bottom: 0.35rem;
      font-weight: 600;
    }

    .message-content {
      font-size: 0.95rem;
      line-height: 1.5;
      white-space: pre-wrap;
    }

    .citations-container {
      margin-top: 1rem;
      padding-top: 0.75rem;
      border-top: 1px solid #334155;
    }

    .citations-header {
      font-size: 0.8rem;
      font-weight: 700;
      color: #38bdf8;
      margin-bottom: 0.5rem;
    }

    .citation-card {
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 0.5rem;
      padding: 0.75rem;
      margin-bottom: 0.5rem;
    }

    .citation-title {
      font-size: 0.85rem;
      font-weight: 600;
      color: #f1f5f9;
    }

    .citation-meta {
      display: flex;
      gap: 0.75rem;
      font-size: 0.75rem;
      color: #94a3b8;
      margin: 0.35rem 0;
    }

    .citation-excerpt {
      font-style: italic;
      font-size: 0.8rem;
      color: #cbd5e1;
      margin: 0.35rem 0 0 0;
      border-left: 2px solid #38bdf8;
      padding-left: 0.5rem;
    }

    .feedback-actions {
      margin-top: 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .feedback-btn {
      background: #0f172a;
      border: 1px solid #334155;
      color: #94a3b8;
      padding: 0.25rem 0.6rem;
      border-radius: 0.375rem;
      font-size: 0.75rem;
      cursor: pointer;
    }

    .feedback-btn.active {
      background: #0284c7;
      color: white;
      border-color: #0284c7;
    }

    .feedback-status {
      font-size: 0.75rem;
      color: #4ade80;
    }

    .typing-bubble {
      display: flex;
      gap: 0.35rem;
      align-items: center;
      padding: 1rem;
    }

    .dot {
      width: 8px;
      height: 8px;
      background: #94a3b8;
      border-radius: 50%;
      animation: blink 1.4s infinite ease-in-out both;
    }

    @keyframes blink {
      0%, 80%, 100% { opacity: 0.3; }
      40% { opacity: 1; }
    }

    .input-bar {
      padding: 1rem 1.5rem;
      background: #1e293b;
      border-top: 1px solid #334155;
      display: flex;
      gap: 0.75rem;
    }

    .chat-input {
      flex: 1;
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 0.5rem;
      padding: 0.75rem 1rem;
      color: white;
      font-size: 0.95rem;
    }

    .chat-input:focus {
      outline: none;
      border-color: #38bdf8;
    }

    .btn-send {
      background: linear-gradient(135deg, #3b82f6, #6366f1);
      color: white;
      border: none;
      border-radius: 0.5rem;
      padding: 0 1.25rem;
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
      max-width: 440px;
      color: white;
    }

    .modal-select, .modal-textarea {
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

    .btn-primary {
      background: #3b82f6;
      border: none;
      color: white;
      padding: 0.5rem 1rem;
      border-radius: 0.375rem;
      cursor: pointer;
    }
  `]
})
export class ChatComponent implements OnInit {
  messages = signal<Message[]>([]);
  questionText = '';
  selectedBook = '';
  sending = false;
  conversationId: string | null = null;
  feedbackMap: Record<string, { liked: boolean; category?: string }> = {};

  // Modal State
  modalMsgId: string | null = null;
  modalLiked = true;
  modalCategory: FeedbackCategory = 'USEFUL';
  modalComment = '';

  constructor(
    private chatService: ChatService,
    private conversationService: ConversationService,
    private feedbackService: FeedbackService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.conversationId = params['conversationId'] || null;
      if (this.conversationId) {
        this.loadMessages(this.conversationId);
      } else {
        this.messages.set([]);
      }
    });
  }

  loadMessages(convId: string): void {
    this.conversationService.getMessages(convId).subscribe({
      next: (msgs) => this.messages.set(msgs)
    });
  }

  sendQuestion(): void {
    if (!this.questionText.trim() || this.sending) return;

    const q = this.questionText.trim();
    this.questionText = '';
    this.sending = true;

    // If no active conversation, create one first
    if (!this.conversationId) {
      this.conversationService.createConversation({ title: q.substring(0, 30) }).subscribe({
        next: (conv) => {
          this.conversationId = conv.id;
          this.executeAsk(q);
        }
      });
    } else {
      this.executeAsk(q);
    }
  }

  private executeAsk(question: string): void {
    if (!this.conversationId) return;

    // Optimistic user message addition
    const tempUserMsg: Message = {
      id: Date.now().toString(),
      conversationId: this.conversationId,
      role: 'USER',
      content: question,
      createdAt: new Date().toISOString()
    };
    this.messages.update((prev) => [...prev, tempUserMsg]);

    this.chatService
      .ask({
        conversationId: this.conversationId,
        question: question,
        bookFilter: this.selectedBook || undefined
      })
      .subscribe({
        next: (res) => {
          this.sending = false;
          const botMsg: Message = {
            id: res.messageId,
            conversationId: this.conversationId!,
            role: 'ASSISTANT',
            content: res.answer,
            citations: res.citations,
            createdAt: new Date().toISOString()
          };
          this.messages.update((prev) => [...prev, botMsg]);
        },
        error: () => {
          this.sending = false;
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
        comment: this.modalComment
      })
      .subscribe({
        next: () => {
          this.feedbackMap[msgId] = {
            liked: this.modalLiked,
            category: this.modalCategory
          };
          this.closeFeedbackModal();
        }
      });
  }
}
