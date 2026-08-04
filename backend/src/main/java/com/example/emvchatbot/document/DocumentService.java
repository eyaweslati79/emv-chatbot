package com.example.emvchatbot.document;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DocumentService {

    private final DocumentRepository documentRepository;

    public List<DocumentDto> listDocuments(String technology, String book) {
        List<EmvDocument> docs;
        if (technology != null && book != null) {
            docs = documentRepository.findByTechnologyAndBook(technology, book);
        } else if (book != null) {
            docs = documentRepository.findByBook(book);
        } else if (technology != null) {
            docs = documentRepository.findByTechnology(technology);
        } else {
            docs = documentRepository.findAll();
        }
        return docs.stream().map(this::toDto).collect(Collectors.toList());
    }

    public DocumentDto getDocument(String id) {
        return toDto(findById(id));
    }

    public DocumentDto upload(UploadDocumentRequest req) {
        EmvDocument doc = EmvDocument.builder()
                .title(req.getTitle())
                .book(req.getBook())
                .technology(req.getTechnology())
                .version(req.getVersion())
                .fileName(req.getFileName())
                .fileSizeBytes(req.getFileSizeBytes())
                .status(DocumentStatus.UPLOADED)
                .uploadedAt(Instant.now())
                .build();
        return toDto(documentRepository.save(doc));
    }

    public DocumentDto index(String id) {
        EmvDocument doc = findById(id);
        if (doc.getStatus() == DocumentStatus.PROCESSING || doc.getStatus() == DocumentStatus.INDEXED) {
            throw new IllegalStateException("Document is already " + doc.getStatus());
        }
        doc.setStatus(DocumentStatus.PROCESSING);
        documentRepository.save(doc);

        // Simulate async indexing (Sprint 01: instant transition)
        doc.setStatus(DocumentStatus.INDEXED);
        doc.setChunkCount(42); // mocked chunk count
        doc.setIndexedAt(Instant.now());
        return toDto(documentRepository.save(doc));
    }

    public DocumentDto reindex(String id) {
        EmvDocument doc = findById(id);
        if (doc.getStatus() != DocumentStatus.INDEXED) {
            throw new IllegalStateException("Document must be INDEXED before reindexing");
        }
        doc.setStatus(DocumentStatus.PROCESSING);
        documentRepository.save(doc);

        doc.setStatus(DocumentStatus.INDEXED);
        doc.setChunkCount(42);
        doc.setIndexedAt(Instant.now());
        return toDto(documentRepository.save(doc));
    }

    public void delete(String id) {
        documentRepository.delete(findById(id));
    }

    private EmvDocument findById(String id) {
        return documentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Document not found: " + id));
    }

    private DocumentDto toDto(EmvDocument d) {
        return DocumentDto.builder()
                .id(d.getId())
                .title(d.getTitle())
                .book(d.getBook())
                .technology(d.getTechnology())
                .version(d.getVersion())
                .fileName(d.getFileName())
                .fileSizeBytes(d.getFileSizeBytes())
                .status(d.getStatus())
                .chunkCount(d.getChunkCount())
                .uploadedAt(d.getUploadedAt())
                .indexedAt(d.getIndexedAt())
                .build();
    }
}
