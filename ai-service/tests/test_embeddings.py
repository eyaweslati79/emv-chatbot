from app.services.embeddings import get_embedding_service


def test_embed_returns_correct_dimension():
    service = get_embedding_service()
    embedding = service.embed("Hello world")

    assert isinstance(embedding, list)
    assert len(embedding) == service.embedding_dim
    assert all(isinstance(x, float) for x in embedding)


def test_embed_batch_returns_list_of_embeddings():
    service = get_embedding_service()
    texts = ["Hello", "World", "Test"]
    embeddings = service.embed_batch(texts)

    assert len(embeddings) == 3
    assert all(len(emb) == service.embedding_dim for emb in embeddings)


def test_similar_texts_have_similar_embeddings():
    service = get_embedding_service()
    text1 = "The card is issued by the bank"
    text2 = "The card is issued by a financial institution"
    text3 = "The weather is sunny today"

    emb1 = service.embed(text1)
    emb2 = service.embed(text2)
    emb3 = service.embed(text3)

    def cosine_similarity(a, b):
        dot = sum(x * y for x, y in zip(a, b))
        norm_a = sum(x * x for x in a) ** 0.5
        norm_b = sum(x * x for x in b) ** 0.5
        return dot / (norm_a * norm_b) if norm_a > 0 and norm_b > 0 else 0

    sim_12 = cosine_similarity(emb1, emb2)
    sim_13 = cosine_similarity(emb1, emb3)

    assert sim_12 > sim_13
