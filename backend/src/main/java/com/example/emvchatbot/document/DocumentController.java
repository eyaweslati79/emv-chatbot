package com.example.emvchatbot.document;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentService documentService;

    /** Documents the caller uploaded (all of them, for an admin). */
    @GetMapping("/my")
    public ResponseEntity<List<DocumentDto>> my(@AuthenticationPrincipal UserDetails user) {
        return ResponseEntity.ok(documentService.listForUser(user.getUsername(), isAdmin(user)));
    }

    @GetMapping
    public ResponseEntity<List<DocumentDto>> list(@AuthenticationPrincipal UserDetails user) {
        return ResponseEntity.ok(documentService.listForUser(user.getUsername(), isAdmin(user)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<DocumentDto> get(
            @AuthenticationPrincipal UserDetails user, @PathVariable String id) {
        return ResponseEntity.ok(documentService.getDocument(id, user.getUsername(), isAdmin(user)));
    }

    /** Any authenticated user may upload their own PDF. */
    @PostMapping(path = "/upload", consumes = "multipart/form-data")
    public ResponseEntity<DocumentDto> upload(
            @AuthenticationPrincipal UserDetails user,
            @RequestPart("file") MultipartFile file,
            @RequestPart(value = "title", required = false) String title) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentService.upload(file, title, user.getUsername()));
    }

    @PostMapping("/{id}/index")
    public ResponseEntity<DocumentDto> index(
            @AuthenticationPrincipal UserDetails user, @PathVariable String id) {
        return ResponseEntity.ok(documentService.index(id, user.getUsername(), isAdmin(user)));
    }

    @PostMapping("/{id}/reindex")
    public ResponseEntity<DocumentDto> reindex(
            @AuthenticationPrincipal UserDetails user, @PathVariable String id) {
        return ResponseEntity.ok(documentService.reindex(id, user.getUsername(), isAdmin(user)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal UserDetails user, @PathVariable String id) {
        documentService.delete(id, user.getUsername(), isAdmin(user));
        return ResponseEntity.noContent().build();
    }

    private boolean isAdmin(UserDetails user) {
        return user.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
