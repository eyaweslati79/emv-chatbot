import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ChangePasswordRequest,
  DeleteAccountRequest,
  ProfileDto,
  UpdateProfileRequest
} from '../models/profile.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private apiUrl = `${environment.apiUrl}/profile`;

  getProfile(): Observable<ProfileDto> {
    return this.http.get<ProfileDto>(this.apiUrl);
  }

  /**
   * Saves the profile and keeps the signed-in session in step with it:
   * the sidebar reads the cached user, and an email change hands back a
   * replacement token that has to be stored or every later request 401s.
   */
  updateProfile(req: UpdateProfileRequest): Observable<ProfileDto> {
    return this.http.put<ProfileDto>(this.apiUrl, req).pipe(
      tap((profile) => this.authService.applyProfileUpdate(profile))
    );
  }

  changePassword(req: ChangePasswordRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/password`, req);
  }

  /** Deletes the account for good, password re-checked server side. */
  deleteAccount(req: DeleteAccountRequest): Observable<void> {
    return this.http.delete<void>(this.apiUrl, { body: req });
  }
}
