import os
from typing import Any

import pymupdf
from docx import Document


class DocumentParser:
    @staticmethod
    def parse_pdf(file_path: str) -> list[dict[str, Any]]:
        documents = []
        filename = os.path.basename(file_path)

        with pymupdf.open(file_path) as doc:
            for page_num in range(doc.page_count):
                page = doc.load_page(page_num)
                text = page.get_text()
                if text.strip():
                    documents.append(
                        {
                            "page_content": text,
                            "metadata": {
                                "source": filename,
                                "page": page_num + 1,
                                "file_type": "pdf",
                            },
                        }
                    )
        return documents

    @staticmethod
    def parse_docx(file_path: str) -> list[dict[str, Any]]:
        doc = Document(file_path)
        filename = os.path.basename(file_path)
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        if not paragraphs:
            return []
        return [
            {
                "page_content": "\n".join(paragraphs),
                "metadata": {"source": filename, "file_type": "docx"},
            }
        ]

    @staticmethod
    def parse_txt(file_path: str) -> list[dict[str, Any]]:
        filename = os.path.basename(file_path)
        with open(file_path, encoding="utf-8") as f:
            text = f.read()
        if not text.strip():
            return []
        return [
            {"page_content": text, "metadata": {"source": filename, "file_type": "txt"}}
        ]

    def parse_file(self, file_path: str) -> list[dict[str, Any]]:
        ext = os.path.splitext(file_path)[1].lower()
        if ext == ".pdf":
            return self.parse_pdf(file_path)
        if ext == ".docx":
            return self.parse_docx(file_path)
        if ext in {".txt", ".md"}:
            return self.parse_txt(file_path)
        raise ValueError(f"Unsupported file extension: {ext}")
