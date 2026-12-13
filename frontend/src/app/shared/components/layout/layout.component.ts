import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ConversationService } from '../../../core/services/conversation.service';
import { Conversation } from '../../../core/models/conversation.model';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="app-layout">
      <!-- Sidebar -->
      <aside class="sidebar" [class.open]="sidebarOpen()">
        <div class="sidebar-header">
          <div class="brand">
            <span class="brand-icon">⚡</span>
            <span class="brand-name">EMV Chatbot</span>
          </div>
          <button class="icon-btn close-sidebar-btn" (click)="toggleSidebar()">✕</button>
        </div>

        <div class="sidebar-action">
          <button class="btn btn-primary new-chat-btn" (click)="createNewConversation()">
            <span>+</span> New conversation
          </button>
        </div>

        <!-- Conversations List -->
        <div class="conversations-section">
          <div class="section-title">Your conversations</div>
          <ul class="conversations-list">
            <li *ngFor="let conv of conversations()"
                class="conversation-item"
                [class.active]="activeConvId === conv.id"
                (click)="selectConversation(conv.id)">
              <span class="conv-icon">💬</span>
              <span class="conv-title">{{ conv.title }}</span>
              <button class="delete-btn" (click)="deleteConversation(conv.id, $event)">🗑️</button>
            </li>
            <li *ngIf="conversations().length === 0" class="empty-state">
              No conversations yet
            </li>
          </ul>
        </div>

        <!-- Navigation Links -->
        <div class="sidebar-nav">
          <a routerLink="/chat" routerLinkActive="active" class="nav-item">
            <span>💬</span> Chat Assistant
          </a>
          <a routerLink="/documents" routerLinkActive="active" class="nav-item">
            <span>📚</span> EMV Documents
          </a>
          <a routerLink="/profile" routerLinkActive="active" class="nav-item">
            <span>👤</span> My Profile
          </a>
          <a *ngIf="isAdmin()" routerLink="/admin/feedback" routerLinkActive="active" class="nav-item admin-link">
            <span>🛡️</span> User Feedback
          </a>
        </div>

        <!-- User Profile -->
        <div class="user-profile" *ngIf="user()">
          <a class="user-link" routerLink="/profile" title="Manage your profile">
            <div class="avatar">{{ user()?.firstName?.charAt(0) || 'U' }}</div>
            <div class="user-info">
              <div class="user-name">{{ user()?.firstName }} {{ user()?.lastName }}</div>
              <div class="user-role">{{ user()?.role }}</div>
            </div>
          </a>
          <button class="icon-btn logout-btn" (click)="logout()" title="Log out">🚪</button>
        </div>
      </aside>

      <!-- Main Content Container -->
      <main class="main-wrapper">
        <header class="topbar">
          <button class="icon-btn hamburger-btn" (click)="toggleSidebar()">☰</button>
          <div class="topbar-title">EMV Technical Documentation AI</div>
          <div class="topbar-actions">
            <span class="badge" [class.badge-admin]="isAdmin()">{{ user()?.role }}</span>
          </div>
        </header>

        <div class="page-content">
          <router-outlet></router-outlet>
        </div>
      </main>
    </div>
  `,
  styles: [`
    .app-layout {
      display: flex;
      height: 100vh;
      width: 100vw;
      overflow: hidden;
      background: #0f172a;
      color: #f8fafc;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }

    .sidebar {
      width: 280px;
      background: #1e293b;
      border-right: 1px solid #334155;
      display: flex;
      flex-direction: column;
      transition: transform 0.3s ease;
      z-index: 50;
    }

    .sidebar-header {
      padding: 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #334155;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-weight: 700;
      font-size: 1.15rem;
      color: #38bdf8;
    }

    .sidebar-action {
      padding: 1rem;
    }

    .new-chat-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%);
      color: white;
      border: none;
      padding: 0.75rem 1rem;
      border-radius: 0.5rem;
      font-weight: 600;
      cursor: pointer;
      transition: opacity 0.2s;
    }

    .new-chat-btn:hover {
      opacity: 0.9;
    }

    .conversations-section {
      flex: 1;
      overflow-y: auto;
      padding: 0.5rem 1rem;
    }

    .section-title {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94a3b8;
      margin-bottom: 0.5rem;
    }

    .conversations-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .conversation-item {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.6rem 0.75rem;
      border-radius: 0.375rem;
      cursor: pointer;
      color: #cbd5e1;
      font-size: 0.9rem;
      margin-bottom: 0.25rem;
      transition: background 0.2s;
    }

    .conversation-item:hover {
      background: #334155;
    }

    .conversation-item.active {
      background: #334155;
      color: #38bdf8;
      font-weight: 600;
    }

    .conv-title {
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .delete-btn {
      background: none;
      border: none;
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.2s;
      font-size: 0.8rem;
    }

    .conversation-item:hover .delete-btn {
      opacity: 1;
    }

    .empty-state {
      font-size: 0.85rem;
      color: #64748b;
      padding: 1rem 0;
      text-align: center;
    }

    .sidebar-nav {
      padding: 0.75rem 1rem;
      border-top: 1px solid #334155;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.6rem 0.75rem;
      color: #94a3b8;
      text-decoration: none;
      border-radius: 0.375rem;
      font-size: 0.9rem;
      font-weight: 500;
      transition: all 0.2s;
    }

    .nav-item:hover, .nav-item.active {
      background: #334155;
      color: #f8fafc;
    }

    .user-profile {
      padding: 1rem;
      border-top: 1px solid #334155;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: #0f172a;
    }

    .user-link {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      overflow: hidden;
      text-decoration: none;
      color: inherit;
      border-radius: 0.375rem;
      padding: 0.25rem;
      transition: background 0.2s;
    }

    .user-link:hover {
      background: #1e293b;
    }

    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: linear-gradient(135deg, #6366f1, #a855f7);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
    }

    .user-info {
      flex: 1;
      overflow: hidden;
    }

    .user-name {
      font-size: 0.85rem;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .user-role {
      font-size: 0.7rem;
      color: #38bdf8;
    }

    .main-wrapper {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .topbar {
      height: 60px;
      background: #1e293b;
      border-bottom: 1px solid #334155;
      display: flex;
      align-items: center;
      padding: 0 1.5rem;
      justify-content: space-between;
    }

    .topbar-title {
      font-weight: 600;
      font-size: 1rem;
      color: #e2e8f0;
    }

    .badge {
      background: #334155;
      color: #38bdf8;
      padding: 0.25rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .badge-admin {
      background: #831843;
      color: #f472b6;
    }

    .icon-btn {
      background: none;
      border: none;
      color: #cbd5e1;
      font-size: 1.2rem;
      cursor: pointer;
    }

    .close-sidebar-btn, .hamburger-btn {
      display: none;
    }

    .page-content {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }

    @media (max-width: 768px) {
      .sidebar {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 0;
        transform: translateX(-100%);
      }
      .sidebar.open {
        transform: translateX(0);
      }
      .close-sidebar-btn, .hamburger-btn {
        display: block;
      }
    }
  `]
})
export class LayoutComponent implements OnInit {
  private authService = inject(AuthService);
  private conversationService = inject(ConversationService);
  private router = inject(Router);

  sidebarOpen = signal(false);
  conversations = signal<Conversation[]>([]);
  activeConvId: string | null = null;
  user = this.authService.currentUser;

  ngOnInit(): void {
    this.loadConversations();
  }

  loadConversations(): void {
    this.conversationService.getConversations().subscribe({
      next: (convs) => this.conversations.set(convs)
    });
  }

  createNewConversation(): void {
    const title = `Chat ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    this.conversationService.createConversation({ title }).subscribe({
      next: (conv) => {
        this.loadConversations();
        this.selectConversation(conv.id);
      }
    });
  }

  selectConversation(id: string): void {
    this.activeConvId = id;
    this.router.navigate(['/chat'], { queryParams: { conversationId: id } });
  }

  deleteConversation(id: string, event: Event): void {
    event.stopPropagation();
    this.conversationService.deleteConversation(id).subscribe({
      next: () => {
        this.loadConversations();
        if (this.activeConvId === id) {
          this.activeConvId = null;
          this.router.navigate(['/chat']);
        }
      }
    });
  }

  toggleSidebar(): void {
    this.sidebarOpen.update(v => !v);
  }

  isAdmin(): boolean {
    return this.authService.hasRole('ADMIN');
  }

  logout(): void {
    this.authService.logout();
  }
}
