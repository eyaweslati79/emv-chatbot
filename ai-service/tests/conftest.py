import os

# Tests ingest sample documents through the real /ingest endpoint. Without
# this, those fixtures land in the same Qdrant collection as real ingested
# EMV books and then surface in production search results. Set before any
# app import so get_settings() picks it up.
os.environ.setdefault("QDRANT_COLLECTION", "emv_documents_test")
