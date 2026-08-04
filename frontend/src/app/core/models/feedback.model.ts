export type FeedbackCategory =
  | 'USEFUL'
  | 'INCORRECT'
  | 'INCOMPLETE'
  | 'MISSING_SOURCE'
  | 'WRONG_SOURCE'
  | 'OTHER';

export interface FeedbackDto {
  id: string;
  messageId: string;
  userId: string;
  liked: boolean;
  category?: FeedbackCategory;
  comment?: string;
  createdAt: string;
}

export interface SubmitFeedbackRequest {
  liked: boolean;
  category?: FeedbackCategory;
  comment?: string;
}
