import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FeedbackService } from '../../core/services/feedback.service';
import { FeedbackDto } from '../../core/models/feedback.model';

@Component({
  selector: 'app-admin-feedback',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="feedback-container">
      <div class="header">
        <h2>Retours et Évaluation RAG (Admin)</h2>
        <p>Consultez les feedbacks soumis par les utilisateurs pour évaluer et optimiser le pipeline IA.</p>
      </div>

      <div class="stats-row">
        <div class="stat-card">
          <div class="stat-value">{{ totalCount() }}</div>
          <div class="stat-label">Total retours</div>
        </div>
        <div class="stat-card stat-positive">
          <div class="stat-value">{{ positiveCount() }}</div>
          <div class="stat-label">Positifs (Likes 👍)</div>
        </div>
        <div class="stat-card stat-negative">
          <div class="stat-value">{{ negativeCount() }}</div>
          <div class="stat-label">Négatifs (Dislikes 👎)</div>
        </div>
      </div>

      <div class="table-card">
        <table class="feedback-table">
          <thead>
            <tr>
              <th>Evaluation</th>
              <th>Catégorie</th>
              <th>Commentaire</th>
              <th>ID Message</th>
              <th>ID Utilisateur</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let fb of feedbacks()">
              <td>
                <span class="pill" [class.pill-like]="fb.liked" [class.pill-dislike]="!fb.liked">
                  {{ fb.liked ? '👍 Utile' : '👎 Inexact' }}
                </span>
              </td>
              <td>
                <span class="category-badge">{{ fb.category || 'N/A' }}</span>
              </td>
              <td class="comment-cell">{{ fb.comment || '(aucun commentaire)' }}</td>
              <td class="id-cell">{{ fb.messageId }}</td>
              <td class="id-cell">{{ fb.userId }}</td>
              <td class="date-cell">{{ fb.createdAt | date:'short' }}</td>
            </tr>

            <tr *ngIf="feedbacks().length === 0">
              <td colspan="6" class="empty-row">Aucun retour d'expérience enregistré.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .feedback-container {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .header h2 {
      margin: 0;
      font-size: 1.5rem;
      color: #f8fafc;
    }

    .header p {
      margin: 0.25rem 0 0 0;
      color: #94a3b8;
      font-size: 0.9rem;
    }

    .stats-row {
      display: flex;
      gap: 1.5rem;
    }

    .stat-card {
      flex: 1;
      background: #1e293b;
      border: 1px solid #334155;
      padding: 1.25rem;
      border-radius: 0.75rem;
      text-align: center;
    }

    .stat-value {
      font-size: 2rem;
      font-weight: 800;
      color: #38bdf8;
    }

    .stat-label {
      font-size: 0.85rem;
      color: #94a3b8;
      margin-top: 0.25rem;
    }

    .stat-positive .stat-value { color: #4ade80; }
    .stat-negative .stat-value { color: #f87171; }

    .table-card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 0.75rem;
      overflow: hidden;
    }

    .feedback-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.9rem;
    }

    .feedback-table th {
      background: #0f172a;
      padding: 0.85rem 1rem;
      color: #94a3b8;
      font-weight: 600;
      border-bottom: 1px solid #334155;
    }

    .feedback-table td {
      padding: 0.85rem 1rem;
      border-bottom: 1px solid #334155;
      color: #e2e8f0;
    }

    .pill {
      padding: 0.25rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 700;
    }

    .pill-like { background: #166534; color: #86efac; }
    .pill-dislike { background: #991b1b; color: #fca5a5; }

    .category-badge {
      background: #334155;
      color: #cbd5e1;
      padding: 0.2rem 0.5rem;
      border-radius: 0.25rem;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .comment-cell {
      max-width: 300px;
    }

    .id-cell {
      font-family: monospace;
      font-size: 0.75rem;
      color: #64748b;
    }

    .date-cell {
      font-size: 0.8rem;
      color: #94a3b8;
    }

    .empty-row {
      text-align: center;
      color: #64748b;
      padding: 2rem;
    }
  `]
})
export class AdminFeedbackComponent implements OnInit {
  feedbacks = signal<FeedbackDto[]>([]);

  constructor(private feedbackService: FeedbackService) {}

  ngOnInit(): void {
    this.feedbackService.getAllFeedback().subscribe({
      next: (data) => this.feedbacks.set(data)
    });
  }

  totalCount(): number {
    return this.feedbacks().length;
  }

  positiveCount(): number {
    return this.feedbacks().filter((f) => f.liked).length;
  }

  negativeCount(): number {
    return this.feedbacks().filter((f) => !f.liked).length;
  }
}
