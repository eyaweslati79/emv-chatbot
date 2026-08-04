import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DocumentDto, UploadDocumentRequest } from '../models/document.model';

@Injectable({
  providedIn: 'root'
})
export class DocumentService {
  private apiUrl = `${environment.apiUrl}/documents`;

  constructor(private http: HttpClient) {}

  getDocuments(technology?: string, book?: string): Observable<DocumentDto[]> {
    let params = new HttpParams();
    if (technology) params = params.set('technology', technology);
    if (book) params = params.set('book', book);

    return this.http.get<DocumentDto[]>(this.apiUrl, { params });
  }

  getDocument(id: string): Observable<DocumentDto> {
    return this.http.get<DocumentDto>(`${this.apiUrl}/${id}`);
  }

  uploadDocument(req: UploadDocumentRequest): Observable<DocumentDto> {
    return this.http.post<DocumentDto>(`${this.apiUrl}/upload`, req);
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
