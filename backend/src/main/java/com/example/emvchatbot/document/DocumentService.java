package com.example.emvchatbot.document;

import com.example.emvchatbot.ai.DocumentIngestionClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final DocumentStorageService storageService;
    private final DocumentIngestionClient ingestionClient;

    /** Documents the caller uploaded; admins see everything. */
    public List<DocumentDto> listForUser(String userEmail, boolean isAdmin) {
        List<EmvDocument> docs = isAdmin
                ? documentRepository.findAllByOrderByUploadedAtDesc()
                : documentRepository.findByUploadedByOrderByUploadedAtDesc(userEmail);
        return docs.stream().map(this::toDto).collect(Collectors.toList());
    }

    public DocumentDto getDocument(String id, String userEmail, boolean isAdmin) {
        return toDto(findOwned(id, userEmail, isAdmin));
    }

    /** Stores the PDF and records it as UPLOADED, ready to be indexed. */
    public DocumentDto upload(MultipartFile file, String title, String userEmail) {
        Path stored = storageService.store(file);

        String originalName = file.getOriginalFilename();
        EmvDocument doc = EmvDocument.builder()
                .title(title != null && !title.isBlank() ? title.trim() : stripExtension(originalName))
                .originalFileName(originalName)
                .filePath(stored.toString())
                .uploadedBy(userEmail)
                .fileSizeBytes(file.getSize())
                .status(DocumentStatus.UPLOADED)
                .uploadedAt(Instant.now())
                .build();

        return toDto(documentRepository.save(doc));
    }

    public DocumentDto index(String id, String userEmail, boolean isAdmin) {
        EmvDocument doc = findOwned(id, userEmail, isAdmin);
        if (doc.getStatus() == DocumentStatus.PROCESSING) {
            throw new IllegalStateException("Document is already being indexed.");
        }
        return runIngestion(doc);
    }

    public DocumentDto reindex(String id, String userEmail, boolean isAdmin) {
        EmvDocument doc = findOwned(id, userEmail, isAdmin);
        if (doc.getStatus() != DocumentStatus.INDEXED) {
            throw new IllegalStateException("Document must be INDEXED before reindexing");
        }
        return runIngestion(doc);
    }

    public void delete(String id, String userEmail, boolean isAdmin) {
        EmvDocument doc = findOwned(id, userEmail, isAdmin);
        ingestionClient.deleteQuietly(doc.getId());
        storageService.deleteQuietly(doc.getFilePath());
        documentRepository.delete(doc);
    }

    /**
     * Loads a document, refusing when it belongs to someone else.
     *
     * <p>The same "not found" error is used for a missing document and for
     * one owned by another user, so the API does not reveal which ids exist.
     */
    public EmvDocument findOwned(String id, String userEmail, boolean isAdmin) {
        EmvDocument doc = documentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Document not found: " + id));
        if (!isAdmin && !userEmail.equals(doc.getUploadedBy())) {
            throw new IllegalArgumentException("Document not found: " + id);
        }
        return doc;
    }

    /**
     * Runs the real RAG ingestion and records the chunk count actually
     * stored in Qdrant. On failure the document is left FAILED rather than
     * reported as indexed with a count nothing backs.
     */
    private DocumentDto runIngestion(EmvDocument doc) {
        doc.setStatus(DocumentStatus.PROCESSING);
        doc.setErrorMessage(null);
        documentRepository.save(doc);

        try {
            int chunkCount = ingestionClient.ingest(
                    doc.getId(), doc.getTitle(), doc.getOriginalFileName(),
                    doc.getVersion(), doc.getFilePath());
            doc.setStatus(DocumentStatus.INDEXED);
            doc.setChunkCount(chunkCount);
            doc.setIndexedAt(Instant.now());
            return toDto(documentRepository.save(doc));
        } catch (RuntimeException e) {
            log.error("Indexing failed for {}: {}", doc.getId(), e.getMessage(), e);
            doc.setStatus(DocumentStatus.FAILED);
            doc.setErrorMessage(e.getMessage());
            documentRepository.save(doc);
            throw new IllegalStateException(
                    "Indexing failed for '" + doc.getTitle() + "': " + e.getMessage(), e);
        }
    }

    private static String stripExtension(String fileName) {
        if (fileName == null || fileName.isBlank()) return "Untitled document";
        int dot = fileName.lastIndexOf('.');
        return dot > 0 ? fileName.substring(0, dot) : fileName;
    }

    private DocumentDto toDto(EmvDocument d) {
        return DocumentDto.builder()
                .id(d.getId())
                .title(d.getTitle())
                .originalFileName(d.getOriginalFileName())
                .uploadedBy(d.getUploadedBy())
                .version(d.getVersion())
                .fileSizeBytes(d.getFileSizeBytes())
                .status(d.getStatus())
                .chunkCount(d.getChunkCount())
                .uploadedAt(d.getUploadedAt())
                .indexedAt(d.getIndexedAt())
                .errorMessage(d.getErrorMessage())
                .build();
    }
}
