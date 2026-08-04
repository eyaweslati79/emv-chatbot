import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { FeedbackDto, SubmitFeedbackRequest } from '../models/feedback.model';

@Injectable({
  providedIn: 'root'
})
export class FeedbackService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  submitFeedback(messageId: string, req: SubmitFeedbackRequest): Observable<FeedbackDto> {
    return this.http.post<FeedbackDto>(`${this.apiUrl}/messages/${messageId}/feedback`, req);
  }

  getAllFeedback(): Observable<FeedbackDto[]> {
    return this.http.get<FeedbackDto[]>(`${this.apiUrl}/admin/feedback`);
  }
}
