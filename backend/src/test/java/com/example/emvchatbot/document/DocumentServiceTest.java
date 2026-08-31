package com.example.emvchatbot.document;

import com.example.emvchatbot.ai.DocumentIngestionClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class DocumentServiceTest {

    private DocumentRepository repository;
    private DocumentStorageService storage;
    private DocumentIngestionClient ingestion;
    private DocumentService service;

    private static final String OWNER = "owner@example.com";
    private static final String OTHER = "someone.else@example.com";

    @BeforeEach
    void setUp() {
        repository = mock(DocumentRepository.class);
        storage = mock(DocumentStorageService.class);
        ingestion = mock(DocumentIngestionClient.class);
        service = new DocumentService(repository, storage, ingestion);
    }

    private EmvDocument ownedDoc(DocumentStatus status) {
        return EmvDocument.builder()
                .id("doc-1")
                .title("My Spec")
                .originalFileName("spec.pdf")
                .filePath("/uploads/spec.pdf")
                .uploadedBy(OWNER)
                .status(status)
                .uploadedAt(Instant.now())
                .build();
    }

    @Test
    void anyUserCanUploadAPdfAndItStartsAsUploaded() {
        var file = new MockMultipartFile("file", "spec.pdf", "application/pdf", "%PDF-1.4".getBytes());
        when(storage.store(file)).thenReturn(Path.of("/uploads/generated.pdf"));
        when(repository.save(any(EmvDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        DocumentDto dto = service.upload(file, "My Spec", OWNER);

        assertThat(dto.getStatus()).isEqualTo(DocumentStatus.UPLOADED);
        assertThat(dto.getUploadedBy()).isEqualTo(OWNER);
        assertThat(dto.getOriginalFileName()).isEqualTo("spec.pdf");
    }

    @Test
    void uploadFallsBackToTheFileNameWhenNoTitleIsGiven() {
        var file = new MockMultipartFile("file", "annual-report.pdf", "application/pdf", "%PDF".getBytes());
        when(storage.store(file)).thenReturn(Path.of("/uploads/generated.pdf"));
        when(repository.save(any(EmvDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        DocumentDto dto = service.upload(file, "  ", OWNER);

        assertThat(dto.getTitle()).isEqualTo("annual-report");
    }

    @Test
    void aUserOnlySeesTheirOwnDocuments() {
        when(repository.findByUploadedByOrderByUploadedAtDesc(OWNER))
                .thenReturn(List.of(ownedDoc(DocumentStatus.INDEXED)));

        List<DocumentDto> docs = service.listForUser(OWNER, false);

        assertThat(docs).hasSize(1);
        verify(repository).findByUploadedByOrderByUploadedAtDesc(OWNER);
        verify(repository, never()).findAllByOrderByUploadedAtDesc();
    }

    @Test
    void anAdminSeesEveryDocument() {
        when(repository.findAllByOrderByUploadedAtDesc())
                .thenReturn(List.of(ownedDoc(DocumentStatus.INDEXED)));

        service.listForUser("admin@example.com", true);

        verify(repository).findAllByOrderByUploadedAtDesc();
    }

    @Test
    void accessingAnotherUsersDocumentIsRefused() {
        when(repository.findById("doc-1")).thenReturn(Optional.of(ownedDoc(DocumentStatus.INDEXED)));

        assertThatThrownBy(() -> service.findOwned("doc-1", OTHER, false))
                .isInstanceOf(IllegalArgumentException.class)
                // Same message as a missing document, so ids are not enumerable.
                .hasMessageContaining("not found");
    }

    @Test
    void anAdminMayAccessAnotherUsersDocument() {
        when(repository.findById("doc-1")).thenReturn(Optional.of(ownedDoc(DocumentStatus.INDEXED)));

        EmvDocument doc = service.findOwned("doc-1", "admin@example.com", true);

        assertThat(doc.getId()).isEqualTo("doc-1");
    }

    @Test
    void indexingStoresTheRealChunkCountReturnedByTheAiService() {
        when(repository.findById("doc-1")).thenReturn(Optional.of(ownedDoc(DocumentStatus.UPLOADED)));
        when(repository.save(any(EmvDocument.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ingestion.ingest(anyString(), anyString(), anyString(), any(), anyString())).thenReturn(137);

        DocumentDto dto = service.index("doc-1", OWNER, false);

        assertThat(dto.getStatus()).isEqualTo(DocumentStatus.INDEXED);
        assertThat(dto.getChunkCount()).isEqualTo(137);
    }

    @Test
    void aFailedIngestionLeavesTheDocumentFailedRatherThanIndexed() {
        EmvDocument doc = ownedDoc(DocumentStatus.UPLOADED);
        when(repository.findById("doc-1")).thenReturn(Optional.of(doc));
        when(repository.save(any(EmvDocument.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ingestion.ingest(anyString(), anyString(), anyString(), any(), anyString()))
                .thenThrow(new IllegalStateException("AI service down"));

        assertThatThrownBy(() -> service.index("doc-1", OWNER, false))
                .isInstanceOf(IllegalStateException.class);

        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.FAILED);
        assertThat(doc.getChunkCount()).isNull();
    }

    @Test
    void deletingADocumentAlsoDropsItsVectorsAndStoredFile() {
        when(repository.findById("doc-1")).thenReturn(Optional.of(ownedDoc(DocumentStatus.INDEXED)));

        service.delete("doc-1", OWNER, false);

        verify(ingestion).deleteQuietly("doc-1");
        verify(storage).deleteQuietly("/uploads/spec.pdf");
        verify(repository).delete(any(EmvDocument.class));
    }
}
