"""PDF and DOCX resume text extraction with explicit validation errors."""

from __future__ import annotations

import io
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import importlib.util

SUPPORTED_EXTENSIONS: dict[str, Literal["pdf", "docx"]] = {
    ".pdf": "pdf",
    ".docx": "docx",
}


def detect_installed_parsers() -> dict[str, bool]:
    """Return actual availability of configured PDF and DOCX extraction libraries."""
    return {
        "pymupdf": importlib.util.find_spec("fitz") is not None,
        "pypdf": importlib.util.find_spec("pypdf") is not None,
        "python_docx": importlib.util.find_spec("docx") is not None,
    }


class ResumeParsingError(Exception):
    """Base error for resume upload validation or text extraction failures."""

    def __init__(self, message: str, *, code: str = "RESUME_PARSING_ERROR", hint: str | None = None):
        super().__init__(message)
        self.message = message
        self.code = code
        self.hint = hint


class UnsupportedFileTypeError(ResumeParsingError):
    """Raised when an uploaded file is neither PDF nor DOCX."""

    def __init__(self, filename: str):
        ext = Path(filename).suffix.lower() or "unknown"
        super().__init__(
            f'Unsupported file type "{ext}". Only PDF (.pdf) and Word (.docx) resumes are accepted.',
            code="UNSUPPORTED_FILE_TYPE",
            hint="Convert your resume to a text-based PDF or DOCX file and upload it again.",
        )


class EmptyResumeError(ResumeParsingError):
    """Raised when the file is 0 bytes or yields no readable text after extraction."""

    def __init__(self, message: str):
        super().__init__(
            message,
            code="EMPTY_RESUME",
            hint="If uploading a scanned image PDF, run OCR first or export a text-selectable PDF/DOCX.",
        )


class FileTooLargeError(ResumeParsingError):
    """Raised when an uploaded resume exceeds the configured size limit."""

    def __init__(self, size_bytes: int, max_bytes: int):
        mb = size_bytes / (1024 * 1024)
        max_mb = max_bytes / (1024 * 1024)
        super().__init__(
            f"Uploaded file ({mb:.2f} MB) exceeds the {max_mb:.0f} MB maximum limit.",
            code="FILE_TOO_LARGE",
            hint="Reduce embedded image sizes or export a lighter PDF/DOCX document.",
        )


@dataclass(frozen=True)
class ParsedResume:
    """Normalized text and basic metadata extracted from a resume document."""

    filename: str
    file_type: Literal["pdf", "docx"]
    text: str
    page_count: int | None
    char_count: int
    word_count: int


def normalize_extracted_text(raw: str) -> str:
    """Clean excessive whitespace while preserving paragraph structure."""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t\f\v]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _extract_pdf_text(content: bytes) -> tuple[str, int | None]:
    """Extract text from PDF bytes using PyMuPDF (fitz), falling back to pypdf."""
    errors: list[str] = []

    try:
        import fitz  # PyMuPDF

        with fitz.open(stream=content, filetype="pdf") as doc:
            pages = [page.get_text("text") for page in doc]
            return "\n\n".join(pages), len(doc)
    except ImportError:
        errors.append("PyMuPDF (fitz) is not installed")
    except Exception as exc:
        errors.append(f"PyMuPDF failed: {exc}")

    try:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(content))
        pages = [(page.extract_text() or "") for page in reader.pages]
        return "\n\n".join(pages), len(reader.pages)
    except ImportError:
        errors.append("pypdf is not installed")
    except Exception as exc:
        errors.append(f"pypdf failed: {exc}")

    raise ResumeParsingError(
        "Could not extract text from the PDF file.",
        code="PDF_EXTRACTION_FAILED",
        hint="; ".join(errors) if errors else "Verify the PDF is not password-protected or corrupted.",
    )


def _extract_docx_text(content: bytes) -> tuple[str, int | None]:
    """Extract text from DOCX paragraphs and tables using python-docx."""
    try:
        from docx import Document
    except ImportError as exc:
        raise ResumeParsingError(
            "DOCX parser (python-docx) is not installed on the backend.",
            code="DOCX_DEPENDENCY_MISSING",
            hint="Install backend dependencies via `pip install -r backend/requirements.txt`.",
        ) from exc

    try:
        document = Document(io.BytesIO(content))
    except Exception as exc:
        raise ResumeParsingError(
            f"Could not read the DOCX file: {exc}",
            code="DOCX_EXTRACTION_FAILED",
            hint="Ensure the file is a valid .docx document (not legacy .doc renamed to .docx).",
        ) from exc

    chunks: list[str] = []
    for paragraph in document.paragraphs:
        if paragraph.text and paragraph.text.strip():
            chunks.append(paragraph.text.strip())

    # Many resumes store experience/skills inside borderless layout tables
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text and cell.text.strip()]
            if cells:
                # Deduplicate adjacent merged cell repetitions
                deduped: list[str] = []
                for value in cells:
                    if not deduped or deduped[-1] != value:
                        deduped.append(value)
                chunks.append(" | ".join(deduped))

    return "\n".join(chunks), None


def extract_resume(
    filename: str,
    content: bytes,
    *,
    max_size_bytes: int = 10 * 1024 * 1024,
) -> ParsedResume:
    """Validate and extract readable text from uploaded PDF or DOCX bytes."""
    safe_name = Path(filename or "resume").name
    ext = Path(safe_name).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise UnsupportedFileTypeError(safe_name)

    if not content:
        raise EmptyResumeError(f'The uploaded file "{safe_name}" is empty (0 bytes).')

    if len(content) > max_size_bytes:
        raise FileTooLargeError(len(content), max_size_bytes)

    file_type = SUPPORTED_EXTENSIONS[ext]
    if file_type == "pdf":
        raw_text, page_count = _extract_pdf_text(content)
    else:
        raw_text, page_count = _extract_docx_text(content)

    normalized = normalize_extracted_text(raw_text)
    if not normalized:
        raise EmptyResumeError(
            f'No readable text could be extracted from "{safe_name}". It may be a scanned image or blank document.'
        )

    words = [w for w in normalized.split() if w]
    return ParsedResume(
        filename=safe_name,
        file_type=file_type,
        text=normalized,
        page_count=page_count,
        char_count=len(normalized),
        word_count=len(words),
    )
