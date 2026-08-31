import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DocumentDto } from '../models/document.model';

@Injectable({
  providedIn: 'root'
})
export class DocumentService {
  private apiUrl = `${environment.apiUrl}/documents`;

  constructor(private http: HttpClient) {}

  /** Documents the signed-in user uploaded (all of them, for an admin). */
  getMyDocuments(): Observable<DocumentDto[]> {
    return this.http.get<DocumentDto[]>(`${this.apiUrl}/my`);
  }

  getDocument(id: string): Observable<DocumentDto> {
    return this.http.get<DocumentDto>(`${this.apiUrl}/${id}`);
  }

  /**
   * Uploads a PDF. Sent as multipart/form-data — the Content-Type header is
   * deliberately not set so the browser adds the multipart boundary itself.
   */
  uploadDocument(file: File, title?: string): Observable<DocumentDto> {
    const form = new FormData();
    form.append('file', file);
    if (title) {
      form.append('title', title);
    }
    return this.http.post<DocumentDto>(`${this.apiUrl}/upload`, form);
  }

  indexDocument(id: string): Observable<DocumentDto> {
    return this.http.post<DocumentDto>(`${this.apiUrl}/${id}/index`, {});
  }

  reindexDocument(id: string): Observable<DocumentDto> {
    return this.http.post<DocumentDto>(`${this.apiUrl}/${id}/reindex`, {});
  }

  deleteDocument(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
