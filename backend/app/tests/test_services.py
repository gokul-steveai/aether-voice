from pathlib import Path

import pytest

from app.services.document_parser import DocumentParser
from app.services.storage import sanitize_filename
from app.services.url_loader import parse_html_to_text


def test_sanitize_filename_strips_traversal():
    result = sanitize_filename("../../secret/report.pdf")
    assert "/" not in result
    assert ".." not in result
    assert result.endswith("_report.pdf")


def test_document_parser_txt_and_empty(tmp_path: Path):
    parser = DocumentParser()

    txt_file = tmp_path / "sample.txt"
    txt_file.write_text("Hello RAG", encoding="utf-8")
    docs = parser.parse_file(str(txt_file))
    assert len(docs) == 1
    assert docs[0]["page_content"] == "Hello RAG"
    assert docs[0]["metadata"]["file_type"] == "txt"

    empty_file = tmp_path / "empty.md"
    empty_file.write_text("   \n  ", encoding="utf-8")
    assert parser.parse_file(str(empty_file)) == []


def test_document_parser_rejects_unknown_extension(tmp_path: Path):
    parser = DocumentParser()
    bad_file = tmp_path / "bad.bin"
    bad_file.write_bytes(b"\x00\x01")
    with pytest.raises(ValueError, match="Unsupported file extension"):
        parser.parse_file(str(bad_file))


def test_parse_html_to_text_extracts_title_and_ignores_scripts():
    html = (
        "<html><head><title>Docs Title</title><script>var x=1;</script></head>"
        "<body><h1>Heading</h1><p>Useful content.</p></body></html>"
    )
    text, title = parse_html_to_text(html)
    assert title == "Docs Title"
    assert "Heading" in text
    assert "Useful content." in text
    assert "var x=1" not in text
