"""Generate valid sample PDF and DOCX resume files from samples/sample_resume_text.txt.

Run locally after installing backend dependencies:
    python samples/generate_sample_files.py
"""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent
TEXT_PATH = ROOT / "sample_resume_text.txt"
PDF_PATH = ROOT / "sample_candidate_resume.pdf"
DOCX_PATH = ROOT / "sample_candidate_resume.docx"


def build_pdf(text: str) -> None:
    import fitz  # PyMuPDF

    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    rect = fitz.Rect(48, 48, 564, 744)
    page.insert_textbox(rect, text, fontsize=10.5, fontname="helv", lineheight=1.35)
    doc.save(str(PDF_PATH))
    doc.close()
    print(f"Generated {PDF_PATH}")


def build_docx(text: str) -> None:
    from docx import Document

    document = Document()
    for line in text.splitlines():
        document.add_paragraph(line)
    document.save(str(DOCX_PATH))
    print(f"Generated {DOCX_PATH}")


def main() -> None:
    if not TEXT_PATH.exists():
        raise FileNotFoundError(f"Missing source sample text: {TEXT_PATH}")
    text = TEXT_PATH.read_text(encoding="utf-8")
    build_pdf(text)
    build_docx(text)


if __name__ == "__main__":
    main()
