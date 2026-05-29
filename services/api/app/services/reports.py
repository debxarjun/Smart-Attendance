from __future__ import annotations

import csv
from datetime import date
from io import BytesIO, StringIO

from openpyxl import Workbook
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.entities import AttendanceRecord


def rows_from_records(records: list[AttendanceRecord]) -> list[list[str]]:
    rows = [["Name", "ID", "Department", "Date", "Time", "Status", "Confidence", "Source"]]
    for record in records:
        user = record.user
        rows.append(
            [
                user.name if user else "",
                user.externalId if user else "",
                record.department,
                record.date.isoformat(),
                record.markedAt.strftime("%H:%M:%S"),
                record.status.value,
                f"{record.confidence:.2%}",
                record.source,
            ]
        )
    return rows


def build_csv(records: list[AttendanceRecord]) -> bytes:
    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerows(rows_from_records(records))
    return buffer.getvalue().encode("utf-8")


def build_xlsx(records: list[AttendanceRecord]) -> bytes:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Attendance"
    for row in rows_from_records(records):
        sheet.append(row)
    for cell in sheet[1]:
        cell.style = "Headline 4"
    for column_cells in sheet.columns:
        width = max(len(str(cell.value or "")) for cell in column_cells) + 2
        sheet.column_dimensions[column_cells[0].column_letter].width = min(width, 34)
    output = BytesIO()
    workbook.save(output)
    return output.getvalue()


def build_pdf(records: list[AttendanceRecord], start: date, end: date) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(output, pagesize=A4, rightMargin=28, leftMargin=28, topMargin=28, bottomMargin=28)
    styles = getSampleStyleSheet()
    story = [
        Paragraph("Attendly Smart Attendance Report", styles["Title"]),
        Paragraph(f"Date range: {start.isoformat()} to {end.isoformat()}", styles["Normal"]),
        Spacer(1, 16),
    ]
    rows = rows_from_records(records)
    table = Table(rows, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(table)
    document.build(story)
    return output.getvalue()
