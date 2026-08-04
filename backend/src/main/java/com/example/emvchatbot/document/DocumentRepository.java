package com.example.emvchatbot.document;

import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface DocumentRepository extends MongoRepository<EmvDocument, String> {
    List<EmvDocument> findByTechnologyAndBook(String technology, String book);
    List<EmvDocument> findByBook(String book);
    List<EmvDocument> findByTechnology(String technology);
}
