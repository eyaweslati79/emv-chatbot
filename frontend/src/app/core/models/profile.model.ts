import { Role } from './user.model';

export interface ProfileDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  createdAt: string;
  documentCount: number;
  conversationCount: number;

  /**
   * A replacement JWT, present only when the change invalidated the one
   * we hold (the token's subject is the email, so changing the email
   * kills the old token). Null on every other response.
   */
  token: string | null;
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
  email: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface DeleteAccountRequest {
  currentPassword: string;
}
