# Phase 2: Knowledge Base & RAG Pipeline Implementation

## Objective
Build a robust, local RAG pipeline capable of ingesting documents (PDF, Docx, TXT), chunking text with semantic overlap, generating free local embeddings, and storing/retrieving vectors via ChromaDB.

---

## Technical Stack
- **Document Loading & Parsing:** `PyMuPDF` (fitz) for PDFs, `python-docx` for Word documents
- **Text Chunking:** LangChain `RecursiveCharacterTextSplitter` (chunk size: 1000, overlap: 200)
- **Embeddings:** HuggingFace Sentence Transformers (`all-MiniLM-L6-v2`) - 100% free, local CPU/GPU inference
- **Vector Database:** `ChromaDB` (Persistent local storage)

---

## Detailed Step-by-Step Implementation Plan

### 1. Document Ingestion Service (`backend/app/services/document_parser.py`)
- **PDF Extraction:** Iterate over pages using `fitz`, extract clean text blocks.
- **Docx Extraction:** Iterate over paragraphs and tables in `docx.Document`.
- **Metadata Tagging:** Attach source filename, page/section number, and ingestion timestamp.

### 2. Embedding & Vector Store Service (`backend/app/services/rag_service.py`)
- Initialize `SentenceTransformerEmbeddings` with model `all-MiniLM-L6-v2`.
- Initialize persistent `Chroma` client at `backend/data/chroma_db`.
- Implement methods:
  - `add_documents(file_path: str)`: Parses file, splits into chunks, computes embeddings, and upserts into ChromaDB.
  - `similarity_search(query: str, k: int = 4)`: Returns top-$k$ relevant text chunks with metadata for context injection.

### 3. RAG Integration API (`backend/app/routers/rag.py`)
- `POST /api/rag/upload`: Upload document file, trigger parser and vector store ingestion.
- `POST /api/rag/query`: Test semantic retrieval against stored documents.

---

## Verification & Testing
- Upload sample PDF document via API.
- Verify vector collection count in ChromaDB.
- Test query retrieval and check relevance score and retrieved text snippets.
