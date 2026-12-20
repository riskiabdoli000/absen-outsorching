import { readFile } from "node:fs/promises";
import path from "node:path";
import type ExcelJS from "exceljs";
import type { jsPDF } from "jspdf";
import { prisma } from "@/lib/prisma";

// Rasio asli public/assets/logo-bpom.png (2000 x 1743 px)
const BPOM_LOGO_ASPECT_RATIO = 2000 / 1743;

export function getPrintedDateWib(): { dateOnly: string; dateTime: string } {
  const now = new Date();
  const dateOnly = now.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timePart = now.toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return {
    dateOnly,
    dateTime: `${dateOnly}, ${timePart} WIB`,
  };
}

export async function loadBpomLogoBuffer(): Promise<Buffer | null> {
  try {
    const logoPath = path.join(
      process.cwd(),
      "public",
      "assets",
      "logo-bpom.png"
    );
    return await readFile(logoPath);
  } catch {
    return null;
  }
}

export async function getPrimaryBpomAddress(): Promise<string> {
  const primarySite = await prisma.site.findFirst({
    where: { isActive: true },
    select: { address: true },
    orderBy: { id: "asc" },
  });
  return (
    primarySite?.address ||
    "Jl. Pangeran Ratu, Jakabaring, Kec. Seberang Ulu I, Kota Palembang, Sumatera Selatan"
  );
}

/**
 * Menggambar Kop Surat Balai Besar POM di Palembang pada baris 1..5 Excel:
 * - Background putih bersih tanpa garis grid
 * - Teks Kop Surat rata tengah penuh di seluruh lebar tabel (kolom 1..totalCols)
 * - Garis ganda pembatas kop di bagian bawah baris 5 (berjarak rapi dari teks)
 */
export function applyExcelKopSurat(params: {
  ws: ExcelJS.Worksheet;
  totalCols: number;
  siteAddress: string;
}) {
  const { ws, totalCols, siteAddress } = params;

  const rowHeightsPt = [22, 28, 19, 19, 8];
  rowHeightsPt.forEach((h, idx) => {
    ws.getRow(idx + 1).height = h;
  });

  // Isi latar putih bersih di area Kop Surat (baris 1..5) agar garis grid hilang
  const whiteFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFFFFF" },
  };
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= totalCols; c++) {
      ws.getRow(r).getCell(c).fill = whiteFill;
    }
  }

  ws.mergeCells(1, 1, 1, totalCols);
  ws.mergeCells(2, 1, 2, totalCols);
  ws.mergeCells(3, 1, 3, totalCols);
  ws.mergeCells(4, 1, 4, totalCols);

  const kop1 = ws.getCell(1, 1);
  kop1.value = "BADAN PENGAWAS OBAT DAN MAKANAN REPUBLIK INDONESIA";
  kop1.font = {
    name: "Calibri",
    size: 11.5,
    bold: true,
    color: { argb: "FF007C92" },
  };
  kop1.alignment = { vertical: "bottom", horizontal: "center" };

  const kop2 = ws.getCell(2, 1);
  kop2.value = "BALAI BESAR POM DI PALEMBANG";
  kop2.font = {
    name: "Calibri",
    size: 18,
    bold: true,
    color: { argb: "FF0F2A33" },
  };
  kop2.alignment = { vertical: "middle", horizontal: "center" };

  const kop3 = ws.getCell(3, 1);
  kop3.value = siteAddress;
  kop3.font = {
    name: "Calibri",
    size: 10,
    color: { argb: "FF475569" },
  };
  kop3.alignment = { vertical: "middle", horizontal: "center" };

  const kop4 = ws.getCell(4, 1);
  kop4.value =
    "Sistem Monitoring Kehadiran Tenaga Alih Daya  •  Balai Besar POM di Palembang";
  kop4.font = {
    name: "Calibri",
    size: 9.5,
    italic: true,
    color: { argb: "FF006B7F" },
  };
  kop4.alignment = { vertical: "top", horizontal: "center" };

  // Garis ganda pembatas Kop Surat di bawah baris 5 agar berjarak rapi dari teks baris 4
  for (let c = 1; c <= totalCols; c++) {
    ws.getRow(5).getCell(c).border = {
      bottom: { style: "double", color: { argb: "FF007C92" } },
    };
  }
}

export function applyExcelSignature(params: {
  ws: ExcelJS.Worksheet;
  startRow: number;
  startCol: number;
  endCol: number;
  dateOnly: string;
}) {
  const { ws, startRow, startCol, endCol, dateOnly } = params;

  ws.mergeCells(startRow, startCol, startRow, endCol);
  ws.mergeCells(startRow + 1, startCol, startRow + 1, endCol);
  ws.mergeCells(startRow + 2, startCol, startRow + 2, endCol);
  ws.mergeCells(startRow + 6, startCol, startRow + 6, endCol);

  ws.getRow(startRow).height = 19;
  ws.getRow(startRow + 1).height = 18;
  ws.getRow(startRow + 2).height = 20;
  ws.getRow(startRow + 6).height = 22;

  ws.getCell(startRow, startCol).value = `Palembang, ${dateOnly}`;
  ws.getCell(startRow, startCol).font = {
    name: "Calibri",
    size: 10,
    color: { argb: "FF0F2A33" },
  };
  ws.getCell(startRow, startCol).alignment = {
    horizontal: "center",
    vertical: "middle",
  };

  ws.getCell(startRow + 1, startCol).value = "Mengetahui,";
  ws.getCell(startRow + 1, startCol).font = {
    name: "Calibri",
    size: 10,
    color: { argb: "FF475569" },
  };
  ws.getCell(startRow + 1, startCol).alignment = {
    horizontal: "center",
    vertical: "middle",
  };

  ws.getCell(startRow + 2, startCol).value =
    "Pengelola Kepegawaian BBPOM di Palembang";
  ws.getCell(startRow + 2, startCol).font = {
    name: "Calibri",
    size: 10,
    bold: true,
    color: { argb: "FF0F2A33" },
  };
  ws.getCell(startRow + 2, startCol).alignment = {
    horizontal: "center",
    vertical: "middle",
  };

  ws.getCell(startRow + 6, startCol).value =
    "( .................................................. )";
  ws.getCell(startRow + 6, startCol).font = {
    name: "Calibri",
    size: 10,
    bold: true,
    color: { argb: "FF0F2A33" },
  };
  ws.getCell(startRow + 6, startCol).alignment = {
    horizontal: "center",
    vertical: "middle",
  };
}

export function applyPdfKopSurat(params: {
  doc: jsPDF;
  logoBuffer: Buffer | null;
  siteAddress: string;
  marginX: number;
}) {
  const { doc, logoBuffer, siteAddress, marginX } = params;
  const pageWidth = doc.internal.pageSize.getWidth();

  if (logoBuffer) {
    const logoBase64 = `data:image/png;base64,${logoBuffer.toString("base64")}`;
    const logoWidthMm = 21.5;
    const logoHeightMm = Number(
      (logoWidthMm / BPOM_LOGO_ASPECT_RATIO).toFixed(2)
    );
    doc.addImage(
      logoBase64,
      "PNG",
      marginX + 2,
      10,
      logoWidthMm,
      logoHeightMm,
      "bpom-logo",
      "FAST"
    );
  }

  const kopCenterX = pageWidth / 2 + 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 124, 146);
  doc.text(
    "BADAN PENGAWAS OBAT DAN MAKANAN REPUBLIK INDONESIA",
    kopCenterX,
    13.5,
    { align: "center" }
  );

  doc.setFontSize(15.5);
  doc.setTextColor(15, 42, 51);
  doc.text("BALAI BESAR POM DI PALEMBANG", kopCenterX, 20, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(siteAddress, kopCenterX, 25, { align: "center" });

  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(0, 107, 127);
  doc.text(
    "Sistem Monitoring Kehadiran Tenaga Alih Daya  •  Balai Besar POM di Palembang",
    kopCenterX,
    29.3,
    { align: "center" }
  );

  doc.setDrawColor(0, 124, 146);
  doc.setLineWidth(0.85);
  doc.line(marginX, 32.5, pageWidth - marginX, 32.5);
  doc.setDrawColor(15, 42, 51);
  doc.setLineWidth(0.25);
  doc.line(marginX, 33.7, pageWidth - marginX, 33.7);
}

export function applyPdfSignatureAndFooter(params: {
  doc: jsPDF;
  marginX: number;
  dateOnly: string;
  footerTitle: string;
}) {
  const { doc, marginX, dateOnly, footerTitle } = params;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 140;
  let signY = finalY + 10;
  if (signY + 30 > pageHeight - 16) {
    doc.addPage();
    signY = 24;
  }

  const signX = pageWidth - marginX - 38;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 42, 51);
  doc.text(`Palembang, ${dateOnly}`, signX, signY, { align: "center" });
  doc.setTextColor(71, 85, 105);
  doc.text("Mengetahui,", signX, signY + 4.5, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 42, 51);
  doc.text(
    "Pengelola Kepegawaian BBPOM di Palembang",
    signX,
    signY + 9,
    { align: "center" }
  );
  doc.text(
    "( .................................................. )",
    signX,
    signY + 25,
    { align: "center" }
  );

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(212, 236, 242);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(86, 112, 121);
    doc.text(footerTitle, marginX, pageHeight - 7.5);
    doc.text(
      `Halaman ${p} dari ${pageCount}`,
      pageWidth - marginX,
      pageHeight - 7.5,
      { align: "right" }
    );
  }
}
