import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { ChatComponent } from './chat.component';
import { DocumentDto } from '../../core/models/document.model';
import { environment } from '../../../environments/environment';

describe('ChatComponent', () => {
  let fixture: ComponentFixture<ChatComponent>;
  let component: ChatComponent;
  let httpMock: HttpTestingController;

  const indexedDoc: DocumentDto = {
    id: 'doc-1',
    title: 'My Spec',
    originalFileName: 'spec.pdf',
    status: 'INDEXED',
    chunkCount: 42,
    uploadedAt: new Date().toISOString()
  };

  const uploadedDoc: DocumentDto = { ...indexedDoc, id: 'doc-2', status: 'UPLOADED', chunkCount: undefined };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatComponent, HttpClientTestingModule],
      providers: [{ provide: ActivatedRoute, useValue: { queryParams: of({}) } }]
    }).compileComponents();

    fixture = TestBed.createComponent(ChatComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  /** Answers the /documents/my request the component fires on init. */
  function flushDocuments(docs: DocumentDto[]): void {
    fixture.detectChanges();
    httpMock.expectOne(`${environment.apiUrl}/documents/my`).flush(docs);
    fixture.detectChanges();
  }

  afterEach(() => httpMock.verify());

  it('no longer offers a Book 2 / Book 3 / Book 4 filter', () => {
    flushDocuments([]);
    const html = fixture.nativeElement.innerHTML;

    expect(html).not.toContain('Book 2');
    expect(html).not.toContain('Book 3');
    expect(html).not.toContain('Book 4');
    expect(html).not.toContain('All books');
  });

  it('shows the upload area and a prompt when no document exists', () => {
    flushDocuments([]);
    const text: string = fixture.nativeElement.textContent;

    expect(text).toContain('Upload a technical PDF document to start.');
    expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeTruthy();
  });

  it('disables the question input and warns while no document is selected', async () => {
    flushDocuments([]);
    // ngModel applies the disabled state asynchronously, so wait for it to settle.
    await fixture.whenStable();
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('.chat-input');
    expect(component.canAsk()).toBe(false);
    expect(input.disabled).toBe(true);
    expect(fixture.nativeElement.textContent)
      .toContain('Please upload a document before asking a question.');
  });

  it('keeps the input disabled while the document is still being indexed', async () => {
    flushDocuments([uploadedDoc]);
    component.selectDocument('doc-2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.canAsk()).toBe(false);
    expect(fixture.nativeElement.querySelector('.chat-input').disabled).toBe(true);
  });

  it('auto-selects an indexed document and shows its name', () => {
    flushDocuments([indexedDoc]);

    expect(component.selectedDocId()).toBe('doc-1');
    expect(component.canAsk()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('My Spec');
  });

  it('sends the selected documentId with the question', () => {
    flushDocuments([indexedDoc]);
    component.conversationId = 'conv-1';
    component.questionText = 'What is SDA?';

    component.sendQuestion();

    const req = httpMock.expectOne(`${environment.apiUrl}/chat/ask`);
    expect(req.request.body.documentId).toBe('doc-1');
    expect(req.request.body.bookFilter).toBeUndefined();
    req.flush({ messageId: 'm1', answer: 'Answer from the document:', citations: [] });
  });

  it('renders source cards once an answer arrives', () => {
    flushDocuments([indexedDoc]);
    component.conversationId = 'conv-1';
    component.questionText = 'What is SDA?';
    component.sendQuestion();

    httpMock.expectOne(`${environment.apiUrl}/chat/ask`).flush({
      messageId: 'm1',
      answer: 'Answer from the document:\n\n"Offline static data authentication…"',
      citations: [
        {
          documentId: 'doc-1',
          documentTitle: 'My Spec',
          originalFileName: 'spec.pdf',
          section: '5 SDA',
          page: 49,
          printedPage: '37',
          excerpt: 'Offline static data authentication…',
          score: 0.82
        }
      ]
    });
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Sources');
    expect(text).toContain('Page: 37');
    expect(text).toContain('5 SDA');
  });

  it('shows no similarity percentage, since passages are copied verbatim', () => {
    flushDocuments([indexedDoc]);
    component.conversationId = 'conv-1';
    component.questionText = 'What is SDA?';
    component.sendQuestion();

    httpMock.expectOne(`${environment.apiUrl}/chat/ask`).flush({
      messageId: 'm1',
      answer: 'Answer from the document:\n\n"Offline static data authentication…"',
      citations: [
        {
          documentId: 'doc-1',
          documentTitle: 'My Spec',
          originalFileName: 'spec.pdf',
          section: '5 SDA',
          page: 49,
          printedPage: '37',
          excerpt: 'Offline static data authentication…',
          score: 0.82
        }
      ]
    });
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    // A percentage would read as "this answer is only 82% right", when the
    // quoted text is in fact identical to the PDF.
    expect(text).not.toContain('82%');
    expect(text).not.toContain('Similarity score');
    expect(text).toContain('Exact quote from the document');
  });
});
