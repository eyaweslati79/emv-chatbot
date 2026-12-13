package com.example.emvchatbot.document;

import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface DocumentRepository extends MongoRepository<EmvDocument, String> {
    List<EmvDocument> findByUploadedByOrderByUploadedAtDesc(String uploadedBy);

    List<EmvDocument> findAllByOrderByUploadedAtDesc();

    long countByUploadedBy(String uploadedBy);
}
