import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { ProfileComponent } from './profile.component';
import { ProfileDto } from '../../core/models/profile.model';
import { environment } from '../../../environments/environment';

describe('ProfileComponent', () => {
  let fixture: ComponentFixture<ProfileComponent>;
  let component: ProfileComponent;
  let httpMock: HttpTestingController;

  const profileUrl = `${environment.apiUrl}/profile`;

  const profile: ProfileDto = {
    id: 'u1',
    email: 'alice@example.com',
    firstName: 'Alice',
    lastName: 'Doe',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00Z',
    documentCount: 2,
    conversationCount: 4,
    token: null
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileComponent, HttpClientTestingModule],
      providers: [{ provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } }]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  /** Answers the GET /profile request the component fires on init. */
  function flushProfile(dto: ProfileDto = profile): void {
    fixture.detectChanges();
    httpMock.expectOne(profileUrl).flush(dto);
    fixture.detectChanges();
  }

  it('shows the account details and what is attached to it', () => {
    flushProfile();
    const text: string = fixture.nativeElement.textContent;

    expect(text).toContain('Alice Doe');
    expect(text).toContain('alice@example.com');
    expect(text).toContain('USER');
    expect(text).toContain('Documents');
    expect(text).toContain('Conversations');
  });

  it('prefills the edit form from the loaded profile', () => {
    flushProfile();

    expect(component.form).toEqual({
      firstName: 'Alice',
      lastName: 'Doe',
      email: 'alice@example.com'
    });
    // Nothing changed yet, so there is nothing to save.
    expect(component.isDirty()).toBe(false);
  });

  it('sends the edited fields as a PUT and refreshes the view', () => {
    flushProfile();
    component.form.firstName = 'Alicia';

    expect(component.isDirty()).toBe(true);
    component.saveProfile();

    const req = httpMock.expectOne(r => r.url === profileUrl && r.method === 'PUT');
    expect(req.request.body).toEqual({
      firstName: 'Alicia',
      lastName: 'Doe',
      email: 'alice@example.com'
    });
    req.flush({ ...profile, firstName: 'Alicia' });
    fixture.detectChanges();

    expect(component.profile()?.firstName).toBe('Alicia');
    expect(fixture.nativeElement.textContent).toContain('Profile updated.');
  });

  it('stores the replacement token when the email changed', () => {
    flushProfile();
    localStorage.setItem('token', 'old-token');
    component.form.email = 'new@example.com';
    component.saveProfile();

    httpMock.expectOne(r => r.url === profileUrl && r.method === 'PUT')
      .flush({ ...profile, email: 'new@example.com', token: 'fresh-token' });

    // The old JWT's subject was the old email, so keeping it would 401.
    expect(localStorage.getItem('token')).toBe('fresh-token');
  });

  it('surfaces the server message when an update is refused', () => {
    flushProfile();
    component.form.email = 'taken@example.com';
    component.saveProfile();

    httpMock.expectOne(r => r.url === profileUrl && r.method === 'PUT')
      .flush({ message: 'Email already in use' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Email already in use');
  });

  it('requires a matching confirmation before a password can be saved', () => {
    flushProfile();

    component.passwordForm = {
      currentPassword: 'current-pass',
      newPassword: 'new-password',
      confirmPassword: 'different'
    };
    expect(component.passwordMismatch()).toBe(true);
    expect(component.canSavePassword()).toBe(false);

    component.passwordForm.confirmPassword = 'new-password';
    expect(component.canSavePassword()).toBe(true);
  });

  it('rejects a new password shorter than 8 characters', () => {
    flushProfile();
    component.passwordForm = {
      currentPassword: 'current-pass',
      newPassword: 'short',
      confirmPassword: 'short'
    };

    expect(component.canSavePassword()).toBe(false);
  });

  it('posts the password change and clears the form', () => {
    flushProfile();
    component.passwordForm = {
      currentPassword: 'current-pass',
      newPassword: 'new-password',
      confirmPassword: 'new-password'
    };

    component.savePassword();

    const req = httpMock.expectOne(r => r.url === `${profileUrl}/password` && r.method === 'PUT');
    expect(req.request.body).toEqual({
      currentPassword: 'current-pass',
      newPassword: 'new-password'
    });
    req.flush(null);
    fixture.detectChanges();

    expect(component.passwordForm.currentPassword).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Password updated.');
  });

  it('hides the delete form until the danger action is opened', () => {
    flushProfile();

    expect(component.confirmingDelete()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Delete my account');

    component.confirmingDelete.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Type DELETE to confirm');
  });

  it('needs both a password and a typed DELETE before deleting', () => {
    flushProfile();

    component.deleteForm = { currentPassword: '', confirmation: 'DELETE' };
    expect(component.canDelete()).toBe(false);

    component.deleteForm = { currentPassword: 'current-pass', confirmation: 'delete' };
    expect(component.canDelete()).toBe(false);

    component.deleteForm = { currentPassword: 'current-pass', confirmation: 'DELETE' };
    expect(component.canDelete()).toBe(true);
  });

  it('sends the password in the DELETE body and signs the user out', () => {
    flushProfile();
    localStorage.setItem('token', 'a-token');
    component.deleteForm = { currentPassword: 'current-pass', confirmation: 'DELETE' };

    component.deleteAccount();

    const req = httpMock.expectOne(r => r.url === profileUrl && r.method === 'DELETE');
    expect(req.request.body).toEqual({ currentPassword: 'current-pass' });
    req.flush(null);

    // The account no longer exists, so the stored session must go with it.
    expect(localStorage.getItem('token')).toBeNull();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/login']);
  });

  it('keeps the user signed in when the delete is refused', () => {
    flushProfile();
    localStorage.setItem('token', 'a-token');
    component.deleteForm = { currentPassword: 'wrong', confirmation: 'DELETE' };

    component.deleteAccount();
    httpMock.expectOne(r => r.url === profileUrl && r.method === 'DELETE')
      .flush({ message: 'Current password is incorrect' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(localStorage.getItem('token')).toBe('a-token');
    expect(fixture.nativeElement.textContent).toContain('Current password is incorrect');
  });
});
