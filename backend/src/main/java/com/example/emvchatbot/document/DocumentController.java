package com.example.emvchatbot.document;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentService documentService;

    @GetMapping
    public ResponseEntity<List<DocumentDto>> list(
            @RequestParam(required = false) String technology,
            @RequestParam(required = false) String book) {
        return ResponseEntity.ok(documentService.listDocuments(technology, book));
    }

    @GetMapping("/{id}")
    public ResponseEntity<DocumentDto> get(@PathVariable String id) {
        return ResponseEntity.ok(documentService.getDocument(id));
    }

    @PostMapping("/upload")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<DocumentDto> upload(@Valid @RequestBody UploadDocumentRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(documentService.upload(req));
    }

    @PostMapping("/{id}/index")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<DocumentDto> index(@PathVariable String id) {
        return ResponseEntity.ok(documentService.index(id));
    }

    @PostMapping("/{id}/reindex")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<DocumentDto> reindex(@PathVariable String id) {
        return ResponseEntity.ok(documentService.reindex(id));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        documentService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
