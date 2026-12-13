import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ProfileService } from '../../core/services/profile.service';
import { ProfileDto } from '../../core/models/profile.model';

type Banner = { kind: 'success' | 'error'; text: string } | null;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="profile-container">
      <div class="profile-header">
        <h2>My Profile</h2>
        <p>Manage your account details, password and data</p>
      </div>

      <div class="banner" *ngIf="banner() as b" [ngClass]="b.kind">
        <span>{{ b.text }}</span>
        <button class="banner-close" (click)="banner.set(null)">✕</button>
      </div>

      <div class="identity-card" *ngIf="profile() as p">
        <div class="avatar-lg">{{ initials() }}</div>
        <div class="identity-info">
          <div class="identity-name">{{ p.firstName }} {{ p.lastName }}</div>
          <div class="identity-email">{{ p.email }}</div>
          <span class="role-pill" [class.role-admin]="p.role === 'ADMIN'">{{ p.role }}</span>
        </div>
        <div class="identity-stats">
          <div class="stat">
            <div class="stat-value">{{ p.documentCount }}</div>
            <div class="stat-label">Documents</div>
          </div>
          <div class="stat">
            <div class="stat-value">{{ p.conversationCount }}</div>
            <div class="stat-label">Conversations</div>
          </div>
          <div class="stat">
            <div class="stat-value">{{ p.createdAt | date:'mediumDate' }}</div>
            <div class="stat-label">Member since</div>
          </div>
        </div>
      </div>

      <!-- Personal information -->
      <section class="card">
        <header class="card-header">
          <h3>Personal information</h3>
          <p>Your name and the email address you sign in with</p>
        </header>

        <form class="form-grid" (ngSubmit)="saveProfile()">
          <label class="field">
            <span>First name</span>
            <input type="text" name="firstName" [(ngModel)]="form.firstName" required />
          </label>

          <label class="field">
            <span>Last name</span>
            <input type="text" name="lastName" [(ngModel)]="form.lastName" required />
          </label>

          <label class="field field-wide">
            <span>Email</span>
            <input type="email" name="email" [(ngModel)]="form.email" required />
            <small class="hint" *ngIf="emailChanged()">
              Changing your email also changes the address you sign in with.
            </small>
          </label>

          <div class="card-actions">
            <button type="button" class="btn btn-ghost" (click)="resetForm()" [disabled]="!isDirty()">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" [disabled]="savingProfile() || !isDirty()">
              {{ savingProfile() ? 'Saving…' : 'Save changes' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Password -->
      <section class="card">
        <header class="card-header">
          <h3>Password</h3>
          <p>Use at least 8 characters</p>
        </header>

        <form class="form-grid" (ngSubmit)="savePassword()">
          <label class="field">
            <span>Current password</span>
            <input type="password" name="currentPassword" [(ngModel)]="passwordForm.currentPassword" required />
          </label>

          <label class="field">
            <span>New password</span>
            <input type="password" name="newPassword" [(ngModel)]="passwordForm.newPassword" required />
          </label>

          <label class="field">
            <span>Confirm new password</span>
            <input type="password" name="confirmPassword" [(ngModel)]="passwordForm.confirmPassword" required />
            <small class="hint error-hint" *ngIf="passwordMismatch()">
              The two passwords do not match.
            </small>
          </label>

          <div class="card-actions">
            <button type="submit" class="btn btn-primary" [disabled]="savingPassword() || !canSavePassword()">
              {{ savingPassword() ? 'Updating…' : 'Update password' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Danger zone -->
      <section class="card danger-card">
        <header class="card-header">
          <h3>Delete account</h3>
          <p>
            This permanently deletes your account, your uploaded documents and their
            indexed content, your conversations and your feedback. It cannot be undone.
          </p>
        </header>

        <button
          *ngIf="!confirmingDelete()"
          type="button"
          class="btn btn-danger"
          (click)="confirmingDelete.set(true)">
          Delete my account
        </button>

        <form class="delete-form" *ngIf="confirmingDelete()" (ngSubmit)="deleteAccount()">
          <label class="field">
            <span>Confirm your password</span>
            <input type="password" name="deletePassword" [(ngModel)]="deleteForm.currentPassword" required />
          </label>

          <label class="field">
            <span>Type DELETE to confirm</span>
            <input type="text" name="deleteConfirmation" [(ngModel)]="deleteForm.confirmation" />
          </label>

          <div class="card-actions">
            <button type="button" class="btn btn-ghost" (click)="cancelDelete()">Cancel</button>
            <button type="submit" class="btn btn-danger" [disabled]="deleting() || !canDelete()">
              {{ deleting() ? 'Deleting…' : 'Permanently delete' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  `,
  styles: [`
    .profile-container {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 820px;
    }

    .profile-header h2 { margin: 0; font-size: 1.5rem; color: #f8fafc; }
    .profile-header p { margin: 0.25rem 0 0 0; color: #94a3b8; font-size: 0.9rem; }

    .banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.7rem 1rem;
      border-radius: 0.5rem;
      font-size: 0.85rem;
    }
    .banner.success { background: rgba(74, 222, 128, 0.15); color: #86efac; }
    .banner.error { background: rgba(248, 113, 113, 0.15); color: #fca5a5; }
    .banner-close { background: none; border: none; color: inherit; cursor: pointer; }

    .identity-card {
      display: flex;
      align-items: center;
      gap: 1.25rem;
      flex-wrap: wrap;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 0.75rem;
      padding: 1.25rem;
    }

    .avatar-lg {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: linear-gradient(135deg, #6366f1, #a855f7);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      font-weight: 700;
      color: #fff;
      flex-shrink: 0;
    }

    .identity-info { flex: 1; min-width: 180px; }
    .identity-name { font-size: 1.1rem; font-weight: 600; color: #f8fafc; }
    .identity-email { font-size: 0.85rem; color: #94a3b8; margin: 0.15rem 0 0.5rem 0; }

    .role-pill {
      background: #334155;
      color: #38bdf8;
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.7rem;
      font-weight: 600;
    }
    .role-pill.role-admin { background: #831843; color: #f472b6; }

    .identity-stats { display: flex; gap: 1.75rem; }
    .stat-value { font-size: 1.1rem; font-weight: 600; color: #f8fafc; }
    .stat-label {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94a3b8;
    }

    .card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 0.75rem;
      padding: 1.25rem;
    }

    .card-header h3 { margin: 0; font-size: 1rem; color: #f8fafc; }
    .card-header p { margin: 0.25rem 0 1rem 0; color: #94a3b8; font-size: 0.85rem; }

    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }

    .field { display: flex; flex-direction: column; gap: 0.35rem; }
    .field-wide { grid-column: 1 / -1; }
    .field > span { font-size: 0.8rem; color: #cbd5e1; font-weight: 500; }

    .field input {
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 0.375rem;
      padding: 0.6rem 0.75rem;
      color: #f8fafc;
      font-size: 0.9rem;
    }
    .field input:focus { outline: none; border-color: #38bdf8; }

    .hint { font-size: 0.75rem; color: #94a3b8; }
    .error-hint { color: #fca5a5; }

    .card-actions {
      grid-column: 1 / -1;
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
    }

    .btn {
      padding: 0.55rem 1.1rem;
      border-radius: 0.375rem;
      border: none;
      cursor: pointer;
      font-weight: 600;
      font-size: 0.85rem;
    }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }

    .btn-primary { background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; }
    .btn-ghost { background: transparent; color: #cbd5e1; border: 1px solid #334155; }
    .btn-danger { background: #b91c1c; color: #fee2e2; }

    .danger-card { border-color: rgba(248, 113, 113, 0.35); }
    .danger-card .card-header h3 { color: #fca5a5; }

    .delete-form {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }

    @media (max-width: 640px) {
      .form-grid, .delete-form { grid-template-columns: 1fr; }
      .identity-stats { gap: 1.25rem; }
    }
  `]
})
export class ProfileComponent implements OnInit {
  private profileService = inject(ProfileService);
  private authService = inject(AuthService);

  profile = signal<ProfileDto | null>(null);
  banner = signal<Banner>(null);
  savingProfile = signal(false);
  savingPassword = signal(false);
  deleting = signal(false);
  confirmingDelete = signal(false);

  form = { firstName: '', lastName: '', email: '' };
  passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
  deleteForm = { currentPassword: '', confirmation: '' };

  initials = computed(() => {
    const p = this.profile();
    if (!p) return 'U';
    return `${p.firstName?.charAt(0) ?? ''}${p.lastName?.charAt(0) ?? ''}`.toUpperCase() || 'U';
  });

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.profileService.getProfile().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.resetForm();
      },
      error: (err) => this.showError(err, 'Could not load your profile.')
    });
  }

  resetForm(): void {
    const p = this.profile();
    this.form = {
      firstName: p?.firstName ?? '',
      lastName: p?.lastName ?? '',
      email: p?.email ?? ''
    };
  }

  isDirty(): boolean {
    const p = this.profile();
    if (!p) return false;
    return this.form.firstName !== p.firstName
      || this.form.lastName !== p.lastName
      || this.form.email !== p.email;
  }

  emailChanged(): boolean {
    const p = this.profile();
    return !!p && this.form.email.trim() !== p.email;
  }

  saveProfile(): void {
    if (!this.isDirty() || this.savingProfile()) return;

    this.savingProfile.set(true);
    this.profileService.updateProfile({
      firstName: this.form.firstName.trim(),
      lastName: this.form.lastName.trim(),
      email: this.form.email.trim()
    }).subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.resetForm();
        this.savingProfile.set(false);
        this.banner.set({ kind: 'success', text: 'Profile updated.' });
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.showError(err, 'Could not update your profile.');
      }
    });
  }

  passwordMismatch(): boolean {
    return !!this.passwordForm.confirmPassword
      && this.passwordForm.newPassword !== this.passwordForm.confirmPassword;
  }

  canSavePassword(): boolean {
    return !!this.passwordForm.currentPassword
      && this.passwordForm.newPassword.length >= 8
      && this.passwordForm.newPassword === this.passwordForm.confirmPassword;
  }

  savePassword(): void {
    if (!this.canSavePassword() || this.savingPassword()) return;

    this.savingPassword.set(true);
    this.profileService.changePassword({
      currentPassword: this.passwordForm.currentPassword,
      newPassword: this.passwordForm.newPassword
    }).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
        this.banner.set({ kind: 'success', text: 'Password updated.' });
      },
      error: (err) => {
        this.savingPassword.set(false);
        this.showError(err, 'Could not update your password.');
      }
    });
  }

  /** Both a password and a typed DELETE, so the account cannot go on a stray click. */
  canDelete(): boolean {
    return !!this.deleteForm.currentPassword && this.deleteForm.confirmation.trim() === 'DELETE';
  }

  cancelDelete(): void {
    this.confirmingDelete.set(false);
    this.deleteForm = { currentPassword: '', confirmation: '' };
  }

  deleteAccount(): void {
    if (!this.canDelete() || this.deleting()) return;

    this.deleting.set(true);
    this.profileService.deleteAccount({ currentPassword: this.deleteForm.currentPassword }).subscribe({
      next: () => {
        this.deleting.set(false);
        // The account is gone, so the stored token now points at nothing.
        this.authService.logout();
      },
      error: (err) => {
        this.deleting.set(false);
        this.showError(err, 'Could not delete your account.');
      }
    });
  }

  private showError(err: unknown, fallback: string): void {
    const message = (err as { error?: { message?: string } })?.error?.message;
    this.banner.set({ kind: 'error', text: message || fallback });
  }
}
