package com.example.emvchatbot.document;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

/** Validates and stores uploaded PDFs on the local filesystem. */
@Slf4j
@Service
public class DocumentStorageService {

    private static final String PDF_CONTENT_TYPE = "application/pdf";
    /** A PDF always starts with the magic bytes "%PDF". */
    private static final byte[] PDF_MAGIC = {0x25, 0x50, 0x44, 0x46};

    private final Path uploadDirectory;
    private final long maxFileSizeBytes;

    public DocumentStorageService(
            @Value("${documents.upload-dir:uploads}") String uploadDirectory,
            @Value("${documents.max-file-size-bytes:26214400}") long maxFileSizeBytes) {
        this.uploadDirectory = Path.of(uploadDirectory).toAbsolutePath().normalize();
        this.maxFileSizeBytes = maxFileSizeBytes;
    }

    /**
     * Stores the upload under a generated name and returns its absolute path.
     *
     * <p>The stored name is generated rather than taken from the upload:
     * a client-supplied name could contain path separators or "..", which
     * would let a write escape the upload directory.
     */
    public Path store(MultipartFile file) {
        validate(file);

        try {
            Files.createDirectories(uploadDirectory);
            Path target = uploadDirectory.resolve(UUID.randomUUID() + ".pdf").normalize();
            if (!target.startsWith(uploadDirectory)) {
                throw new IllegalArgumentException("Resolved upload path escapes the upload directory");
            }
            try (var in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
            return target;
        } catch (IOException e) {
            log.error("Could not store uploaded file: {}", e.getMessage(), e);
            throw new IllegalStateException("Could not store the uploaded file: " + e.getMessage(), e);
        }
    }

    public void deleteQuietly(String filePath) {
        if (filePath == null || filePath.isBlank()) return;
        try {
            Path path = Path.of(filePath).toAbsolutePath().normalize();
            // Never delete outside the upload directory, whatever the record says.
            if (path.startsWith(uploadDirectory)) {
                Files.deleteIfExists(path);
            }
        } catch (IOException e) {
            log.warn("Could not delete {}: {}", filePath, e.getMessage());
        }
    }

    private void validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("No file was uploaded.");
        }
        if (file.getSize() > maxFileSizeBytes) {
            throw new IllegalArgumentException(
                    "File is too large. Maximum size is " + (maxFileSizeBytes / (1024 * 1024)) + " MB.");
        }

        String contentType = file.getContentType();
        String name = file.getOriginalFilename();
        boolean looksPdf = PDF_CONTENT_TYPE.equalsIgnoreCase(contentType)
                || (name != null && name.toLowerCase().endsWith(".pdf"));
        if (!looksPdf) {
            throw new IllegalArgumentException("Only PDF files are accepted.");
        }

        // Content type and extension are both client-supplied, so confirm the
        // bytes really are a PDF before storing.
        try (var in = file.getInputStream()) {
            byte[] header = in.readNBytes(PDF_MAGIC.length);
            if (header.length < PDF_MAGIC.length) {
                throw new IllegalArgumentException("File is not a valid PDF.");
            }
            for (int i = 0; i < PDF_MAGIC.length; i++) {
                if (header[i] != PDF_MAGIC[i]) {
                    throw new IllegalArgumentException("File is not a valid PDF.");
                }
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Could not read the uploaded file.", e);
        }
    }
}
