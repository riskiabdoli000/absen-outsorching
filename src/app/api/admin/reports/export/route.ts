import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { requireAdmin } from "@/lib/admin-guard";
import {
  formatDuration,
  getWibDateString,
  isValidMonthString,
} from "@/lib/time";
import {
  formatShiftDisplay,
  getMonthlyReportData,
  type MonthlyReportResult,
} from "@/lib/monthly-report";
import {
  applyExcelKopSurat,
  applyExcelSignature,
  applyPdfKopSurat,
  applyPdfSignatureAndFooter,
  getPrintedDateWib,
  loadBpomLogoBuffer,
} from "@/lib/export-helpers";

export const runtime = "nodejs";

async function buildExcelReport(
  report: MonthlyReportResult,
  printed: { dateOnly: string; dateTime: string }
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Balai Besar POM di Palembang";
  workbook.created = new Date();

  const sheetTitle = `Rekap ${report.periodSlug}`.slice(0, 31);
  const ws = workbook.addWorksheet(sheetTitle, {
    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.45,
        bottom: 0.45,
        header: 0.2,
        footer: 0.2,
      },
    },
    views: [{ showGridLines: true }],
  });

  // Lebar kolom (14 kolom: A..N)
  ws.columns = [
    { key: "no", width: 6 },
    { key: "nik", width: 21 },
    { key: "name", width: 30 },
    { key: "position", width: 19 },
    { key: "shift", width: 27 },
    { key: "hadir", width: 9 },
    { key: "terlambat", width: 11 },
    { key: "totalMasuk", width: 13 },
    { key: "izin", width: 9 },
    { key: "sakit", width: 9 },
    { key: "cuti", width: 9 },
    { key: "libur", width: 9 },
    { key: "alpha", width: 9 },
    { key: "jamKerja", width: 17 },
  ];

  applyExcelKopSurat({
    ws,
    totalCols: 14,
    siteAddress: report.siteAddress,
  });

  ws.getRow(6).height = 10;

  // Judul & Metadata Laporan (Row 7 - 9)
  ws.mergeCells("A7:N7");
  ws.getRow(7).height = 25;
  const titleCell = ws.getCell("A7");
  titleCell.value = "LAPORAN REKAPITULASI ABSENSI BULANAN";
  titleCell.font = {
    name: "Calibri",
    size: 13,
    bold: true,
    color: { argb: "FF0F2A33" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEEF8FB" },
  };

  ws.mergeCells("A8:N8");
  ws.getRow(8).height = 20;
  const subCell = ws.getCell("A8");
  subCell.value = `Periode: ${report.periodLabel}   |   Jabatan: ${report.positionLabel}   |   Lokasi: ${report.siteLabel}`;
  subCell.font = {
    name: "Calibri",
    size: 10,
    bold: true,
    color: { argb: "FF006B7F" },
  };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  subCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEEF8FB" },
  };

  ws.mergeCells("A9:N9");
  ws.getRow(9).height = 19;
  const metaCell = ws.getCell("A9");
  metaCell.value = `Total Personel: ${report.rows.length} Orang   •   Total Kehadiran: ${report.totals.totalMasuk} Kali   •   Akumulasi Jam Kerja: ${report.totals.totalWorkMinutes > 0 ? formatDuration(report.totals.totalWorkMinutes) : "0j 0m"}   •   Dicetak: ${printed.dateTime}`;
  metaCell.font = {
    name: "Calibri",
    size: 9.5,
    color: { argb: "FF567079" },
  };
  metaCell.alignment = { vertical: "middle", horizontal: "center" };
  metaCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF7FCFE" },
  };

  for (let r = 7; r <= 9; r++) {
    for (let c = 1; c <= 14; c++) {
      ws.getRow(r).getCell(c).border = {
        top: r === 7 ? { style: "thin", color: { argb: "FFBFEAF2" } } : undefined,
        bottom:
          r === 9 ? { style: "thin", color: { argb: "FFBFEAF2" } } : undefined,
        left: c === 1 ? { style: "thin", color: { argb: "FFBFEAF2" } } : undefined,
        right:
          c === 14 ? { style: "thin", color: { argb: "FFBFEAF2" } } : undefined,
      };
    }
  }

  ws.getRow(10).height = 10;

  // Header Tabel (Row 11)
  const headerLabels = [
    "No",
    "NIK",
    "Nama Karyawan",
    "Jabatan",
    "Shift Kerja",
    "Hadir",
    "Terlambat",
    "Total Masuk",
    "Izin",
    "Sakit",
    "Cuti",
    "Libur",
    "Alpha",
    "Total Jam Kerja",
  ];
  const headerRow = ws.getRow(11);
  headerRow.height = 32;
  headerLabels.forEach((label, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = label;
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF007C92" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: idx >= 1 && idx <= 4 ? "left" : "center",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF00687A" } },
      bottom: { style: "medium", color: { argb: "FF005868" } },
      left: { style: "thin", color: { argb: "FF00687A" } },
      right: { style: "thin", color: { argb: "FF00687A" } },
    };
  });

  // Baris Data
  report.rows.forEach((r, idx) => {
    const rowNumber = 12 + idx;
    const row = ws.getRow(rowNumber);
    row.height = 23;
    const isAlt = idx % 2 === 1;
    const rowFill: ExcelJS.Fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: isAlt ? "FFF4FAFC" : "FFFFFFFF" },
    };

    const values: Array<string | number> = [
      idx + 1,
      r.nik,
      r.name,
      r.position,
      formatShiftDisplay(r.position, r.shift),
      r.hadir,
      r.terlambat,
      r.totalMasuk,
      r.izin,
      r.sakit,
      r.cuti,
      r.libur,
      r.alpha,
      formatDuration(r.totalWorkMinutes),
    ];

    values.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      cell.fill =
        colIdx === 7
          ? {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFE6F7FA" },
            }
          : rowFill;

      let textColor = "FF0F2A33";
      let isBold = false;
      if (colIdx === 2 || colIdx === 13) isBold = true;
      if (colIdx === 3) {
        textColor = "FF007C92";
        isBold = true;
      } else if (colIdx === 5) {
        textColor = "FF047857";
        isBold = true;
      } else if (colIdx === 6) {
        textColor = "FFB45309";
        isBold = true;
      } else if (colIdx === 7) {
        textColor = "FF006B7F";
        isBold = true;
      }

      cell.font = {
        name: colIdx === 1 ? "Consolas" : "Calibri",
        size: 10,
        bold: isBold,
        color: { argb: textColor },
      };

      if (colIdx === 1) {
        cell.numFmt = "@";
      }

      cell.alignment = {
        vertical: "middle",
        horizontal:
          colIdx === 2 || colIdx === 3 || colIdx === 4
            ? "left"
            : colIdx === 13
              ? "right"
              : "center",
      };

      cell.border = {
        top: { style: "thin", color: { argb: "FFDCEFF4" } },
        bottom: { style: "thin", color: { argb: "FFDCEFF4" } },
        left: { style: "thin", color: { argb: "FFDCEFF4" } },
        right: { style: "thin", color: { argb: "FFDCEFF4" } },
      };
    });
  });

  // Baris Total
  const totalRowNum = 12 + report.rows.length;
  ws.mergeCells(totalRowNum, 1, totalRowNum, 5);
  const totalRow = ws.getRow(totalRowNum);
  totalRow.height = 26;

  totalRow.getCell(1).value = `TOTAL KESELURUHAN (${report.rows.length} KARYAWAN)`;
  totalRow.getCell(6).value = report.totals.hadir;
  totalRow.getCell(7).value = report.totals.terlambat;
  totalRow.getCell(8).value = report.totals.totalMasuk;
  totalRow.getCell(9).value = report.totals.izin;
  totalRow.getCell(10).value = report.totals.sakit;
  totalRow.getCell(11).value = report.totals.cuti;
  totalRow.getCell(12).value = report.totals.libur;
  totalRow.getCell(13).value = report.totals.alpha;
  totalRow.getCell(14).value =
    report.totals.totalWorkMinutes > 0
      ? formatDuration(report.totals.totalWorkMinutes)
      : "0j 0m";

  for (let c = 1; c <= 14; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE6F7FA" },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: c === 8 || c === 14 ? "FF006B7F" : "FF0F2A33" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: c === 1 ? "left" : c === 14 ? "right" : "center",
    };
    cell.border = {
      top: { style: "medium", color: { argb: "FF007C92" } },
      bottom: { style: "double", color: { argb: "FF007C92" } },
      left: { style: "thin", color: { argb: "FFBFEAF2" } },
      right: { style: "thin", color: { argb: "FFBFEAF2" } },
    };
  }

  applyExcelSignature({
    ws,
    startRow: totalRowNum + 3,
    startCol: 11,
    endCol: 14,
    dateOnly: printed.dateOnly,
  });

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}

async function buildPdfReport(
  report: MonthlyReportResult,
  printed: { dateOnly: string; dateTime: string }
): Promise<Buffer> {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const marginX = 14;

  const logoBuffer = await loadBpomLogoBuffer();
  applyPdfKopSurat({
    doc,
    logoBuffer,
    siteAddress: report.siteAddress,
    marginX,
  });

  // Judul Dokumen
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 42, 51);
  doc.text("LAPORAN REKAPITULASI ABSENSI BULANAN", pageWidth / 2, 40.5, {
    align: "center",
  });

  // Kotak Info Metadata Laporan
  doc.setFillColor(238, 248, 251); // #eef8fb
  doc.setDrawColor(191, 234, 242); // #bfeaf2
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, 43.5, pageWidth - marginX * 2, 13, 2, 2, "FD");

  doc.setFontSize(8.2);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 107, 127);
  doc.text(`Periode : ${report.periodLabel}`, marginX + 4, 48.5);
  doc.text(`Jabatan : ${report.positionLabel}`, marginX + 86, 48.5);
  doc.text(`Lokasi : ${report.siteLabel}`, marginX + 165, 48.5);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(51, 65, 85);
  doc.text(`Total Personel : ${report.rows.length} Orang`, marginX + 4, 53.7);
  doc.text(
    `Total Kehadiran : ${report.totals.totalMasuk} Kali`,
    marginX + 86,
    53.7
  );
  doc.text(
    `Total Jam Kerja : ${report.totals.totalWorkMinutes > 0 ? formatDuration(report.totals.totalWorkMinutes) : "0j 0m"}   |   Dicetak: ${printed.dateTime}`,
    marginX + 165,
    53.7
  );

  // Tabel Rekapitulasi
  const tableBody = report.rows.map((r, idx) => [
    String(idx + 1),
    r.nik,
    r.name,
    r.position,
    formatShiftDisplay(r.position, r.shift),
    String(r.hadir),
    String(r.terlambat),
    String(r.totalMasuk),
    String(r.izin),
    String(r.sakit),
    String(r.cuti),
    String(r.libur),
    String(r.alpha),
    formatDuration(r.totalWorkMinutes),
  ]);

  const tableFoot = [
    [
      {
        content: `TOTAL KESELURUHAN (${report.rows.length} KARYAWAN)`,
        colSpan: 5,
        styles: { halign: "left" as const },
      },
      String(report.totals.hadir),
      String(report.totals.terlambat),
      String(report.totals.totalMasuk),
      String(report.totals.izin),
      String(report.totals.sakit),
      String(report.totals.cuti),
      String(report.totals.libur),
      String(report.totals.alpha),
      report.totals.totalWorkMinutes > 0
        ? formatDuration(report.totals.totalWorkMinutes)
        : "0j 0m",
    ],
  ];

  autoTable(doc, {
    startY: 60,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [
      [
        "No",
        "NIK",
        "Nama Karyawan",
        "Jabatan",
        "Shift Kerja",
        "Hadir",
        "Terlambat",
        "Total Masuk",
        "Izin",
        "Sakit",
        "Cuti",
        "Libur",
        "Alpha",
        "Jam Kerja",
      ],
    ],
    body:
      tableBody.length > 0
        ? tableBody
        : [
            [
              {
                content: "Tidak ada data absensi untuk filter yang dipilih.",
                colSpan: 14,
                styles: { halign: "center" as const },
              },
            ],
          ],
    foot: tableBody.length > 0 ? tableFoot : undefined,
    showFoot: "lastPage",
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2.3,
      lineColor: [212, 236, 242],
      lineWidth: 0.25,
      textColor: [15, 42, 51],
      valign: "middle",
    },
    headStyles: {
      fillColor: [0, 124, 146],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
      lineColor: [0, 104, 122],
      lineWidth: 0.3,
    },
    footStyles: {
      fillColor: [230, 247, 250],
      textColor: [15, 42, 51],
      fontStyle: "bold",
      halign: "center",
      lineColor: [0, 124, 146],
      lineWidth: 0.35,
    },
    alternateRowStyles: {
      fillColor: [244, 250, 252],
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 9 },
      1: { halign: "center", cellWidth: 31 },
      2: { halign: "left", cellWidth: 41, fontStyle: "bold" },
      3: { halign: "left", cellWidth: 26, textColor: [0, 124, 146], fontStyle: "bold" },
      4: { halign: "left", cellWidth: 37 },
      5: { halign: "center", cellWidth: 12, textColor: [4, 120, 87], fontStyle: "bold" },
      6: { halign: "center", cellWidth: 15, textColor: [180, 83, 9], fontStyle: "bold" },
      7: {
        halign: "center",
        cellWidth: 16,
        fillColor: [230, 247, 250],
        textColor: [0, 107, 127],
        fontStyle: "bold",
      },
      8: { halign: "center", cellWidth: 10 },
      9: { halign: "center", cellWidth: 10 },
      10: { halign: "center", cellWidth: 10 },
      11: { halign: "center", cellWidth: 11, textColor: [190, 18, 60], fontStyle: "bold" },
      12: { halign: "center", cellWidth: 11 },
      13: { halign: "right", cellWidth: 30, fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "foot" && data.column.index === 13) {
        data.cell.styles.halign = "right";
      }
    },
  });

  applyPdfSignatureAndFooter({
    doc,
    marginX,
    dateOnly: printed.dateOnly,
    footerTitle: `Balai Besar POM di Palembang  •  Laporan Rekap Absensi (${report.periodLabel})`,
  });

  const pdfBytes = doc.output("arraybuffer");
  return Buffer.from(pdfBytes);
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") || "excel").toLowerCase();
  const monthParam =
    searchParams.get("month") || getWibDateString(new Date()).slice(0, 7);
  const dayParam = searchParams.get("day");
  const siteId = searchParams.get("siteId");
  const positionId = searchParams.get("positionId");
  const search = searchParams.get("search");

  if (!isValidMonthString(monthParam)) {
    return NextResponse.json(
      { error: "Format bulan harus YYYY-MM (01-12)." },
      { status: 400 }
    );
  }

  if (format !== "excel" && format !== "pdf") {
    return NextResponse.json(
      { error: "Format ekspor harus 'excel' atau 'pdf'." },
      { status: 400 }
    );
  }

  const report = await getMonthlyReportData({
    monthParam,
    dayParam,
    siteId,
    positionId,
    search,
  });
  const printed = getPrintedDateWib();
  const safeBaseName = `Laporan-Absensi-BBPOM-Palembang-${report.periodSlug}`;

  if (format === "pdf") {
    const buffer = await buildPdfReport(report, printed);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeBaseName}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const buffer = await buildExcelReport(report, printed);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeBaseName}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
