"""Unit tests for PDF and DOCX resume text extraction."""

from __future__ import annotations

import io

import pytest

from app.resume_parser import (
    EmptyResumeError,
    UnsupportedFileTypeError,
    extract_resume,
    normalize_extracted_text,
)


def test_normalize_extracted_text() -> None:
    raw = "Hello   world\r\n\r\n\r\nLine\t\ttwo   "
    assert normalize_extracted_text(raw) == "Hello world\n\nLine two"


def test_unsupported_file_type_raises() -> None:
    with pytest.raises(UnsupportedFileTypeError):
        extract_resume("resume.txt", b"Plain text resume")


def test_empty_file_raises() -> None:
    with pytest.raises(EmptyResumeError):
        extract_resume("resume.pdf", b"")


def test_pdf_text_extraction_roundtrip() -> None:
    fitz = pytest.importorskip("fitz")
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Asha Verma - Python and FastAPI Engineer")
    pdf_bytes = doc.tobytes()
    doc.close()

    parsed = extract_resume("asha_verma.pdf", pdf_bytes)
    assert parsed.file_type == "pdf"
    assert parsed.page_count == 1
    assert "Asha Verma" in parsed.text
    assert "FastAPI" in parsed.text


def test_docx_text_extraction_roundtrip() -> None:
    docx = pytest.importorskip("docx")
    document = docx.Document()
    document.add_paragraph("David Okafor")
    document.add_paragraph("Skills: SQL, React, TypeScript")
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Project"
    table.cell(0, 1).text = "Energy Dashboard"

    buffer = io.BytesIO()
    document.save(buffer)

    parsed = extract_resume("david_okafor.docx", buffer.getvalue())
    assert parsed.file_type == "docx"
    assert "David Okafor" in parsed.text
    assert "Energy Dashboard" in parsed.text


def test_file_too_large_raises() -> None:
    from app.resume_parser import FileTooLargeError

    with pytest.raises(FileTooLargeError):
        extract_resume("large.pdf", b"x" * 2048, max_size_bytes=1024)


def test_corrupt_docx_raises_parsing_error() -> None:
    from app.resume_parser import ResumeParsingError

    with pytest.raises(ResumeParsingError) as exc_info:
        extract_resume("broken.docx", b"not a real zip archive")
    assert exc_info.value.code == "DOCX_EXTRACTION_FAILED"


def test_blank_pdf_raises_empty_resume_error() -> None:
    fitz = pytest.importorskip("fitz")
    doc = fitz.open()
    doc.new_page()  # blank page with no text
    pdf_bytes = doc.tobytes()
    doc.close()

    with pytest.raises(EmptyResumeError):
        extract_resume("blank.pdf", pdf_bytes)
