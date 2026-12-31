import { NextResponse } from "next/server";
import { AttendanceStatus, Prisma } from "@prisma/client";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { requireAdminOrEksekutif } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import {
  calculateWorkMinutes,
  formatDateId,
  formatDuration,
  formatTimeWib,
  getWibDateString,
  parseValidDateOnly,
} from "@/lib/time";
import {
  applyExcelKopSurat,
  applyExcelSignature,
  applyPdfKopSurat,
  applyPdfSignatureAndFooter,
  getPrimaryBpomAddress,
  getPrintedDateWib,
  loadBpomLogoBuffer,
} from "@/lib/export-helpers";

export const runtime = "nodejs";

function formatShortDate(dateVal: Date): string {
  const iso = dateVal.toISOString().slice(0, 10);
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function getLocationModeLabel(row: {
  status: string;
  isWfh: boolean;
  isOutsideRadius: boolean;
  checkInDistance: number | null;
}): string {
  const dist =
    row.checkInDistance !== null ? ` (${row.checkInDistance} m)` : "";
  if (
    row.status === "IZIN" ||
    row.status === "SAKIT" ||
    row.status === "CUTI" ||
    row.status === "LIBUR"
  ) {
    return row.isOutsideRadius
      ? `Luar Lokasi (${row.status})${dist}`
      : `Di Lokasi (${row.status})${dist}`;
  }
  if (row.isWfh) return `WFH (Luar Lokasi)${dist}`;
  if (row.isOutsideRadius) return `Dinas Luar${dist}`;
  return `Di Lokasi${dist}`;
}

function getDeviceAndNotesLabel(row: {
  isDeviceMismatch: boolean;
  deviceMismatchNote: string | null;
  checkInDeviceName: string | null;
  notes: string | null;
}): string {
  const parts: string[] = [];
  if (row.isDeviceMismatch) {
    parts.push(`[Perangkat Berbeda] ${row.deviceMismatchNote || ""}`.trim());
  }
  if (row.notes) {
    parts.push(row.notes);
  }
  if (parts.length === 0 && row.checkInDeviceName) {
    return `Normal (${row.checkInDeviceName})`;
  }
  return parts.join(" | ") || "-";
}

function getShiftLabel(
  posName: string | undefined,
  shiftName: string | undefined
): string {
  if ((posName ?? "").toLowerCase().includes("security")) {
    return shiftName || "Rolling Shift";
  }
  return shiftName || "-";
}

export async function GET(request: Request) {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") || "excel").toLowerCase();
  const startDateStr =
    searchParams.get("startDate") || getWibDateString(new Date());
  const endDateStr = searchParams.get("endDate") || startDateStr;
  const siteId = searchParams.get("siteId");
  const positionId = searchParams.get("positionId");
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim() ?? "";

  if (format !== "excel" && format !== "pdf") {
    return NextResponse.json(
      { error: "Format ekspor harus 'excel' atau 'pdf'." },
      { status: 400 }
    );
  }

  const startDate = parseValidDateOnly(startDateStr);
  const endDate = parseValidDateOnly(endDateStr);
  if (!startDate || !endDate) {
    return NextResponse.json(
      { error: "Format tanggal ekspor tidak valid (YYYY-MM-DD)." },
      { status: 400 }
    );
  }
  if (endDate < startDate) {
    return NextResponse.json(
      { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
      { status: 400 }
    );
  }

  let parsedSiteId: number | null = null;
  if (siteId && siteId !== "all") {
    parsedSiteId = Number(siteId);
    if (!Number.isInteger(parsedSiteId) || parsedSiteId <= 0) {
      return NextResponse.json(
        { error: "Filter lokasi tidak valid." },
        { status: 400 }
      );
    }
  }

  let parsedPositionId: number | null = null;
  if (positionId && positionId !== "all") {
    parsedPositionId = Number(positionId);
    if (!Number.isInteger(parsedPositionId) || parsedPositionId <= 0) {
      return NextResponse.json(
        { error: "Filter jabatan tidak valid." },
        { status: 400 }
      );
    }
  }

  const validStatuses = Object.values(AttendanceStatus) as string[];
  if (status && status !== "all" && !validStatuses.includes(status)) {
    return NextResponse.json(
      { error: "Filter status absensi tidak valid." },
      { status: 400 }
    );
  }

  const where: Prisma.AttendanceWhereInput = {
    date: {
      gte: startDate,
      lte: endDate,
    },
  };

  if (parsedSiteId !== null) where.siteId = parsedSiteId;
  if (status && status !== "all") where.status = status as AttendanceStatus;

  const userFilter: Prisma.UserWhereInput = {};
  if (parsedPositionId !== null) {
    userFilter.positionId = parsedPositionId;
  }
  if (search) {
    userFilter.OR = [
      { name: { contains: search } },
      { nik: { contains: search } },
    ];
  }
  if (Object.keys(userFilter).length > 0) {
    where.user = userFilter;
  }

  const [attendances, posRecord, siteAddress, logoBuffer] = await Promise.all([
    prisma.attendance.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            nik: true,
            name: true,
            position: { select: { id: true, name: true } },
          },
        },
        site: { select: { id: true, name: true } },
        shift: { select: { id: true, name: true } },
      },
      orderBy: [{ date: "desc" }, { checkInTime: "desc" }],
    }),
    parsedPositionId !== null
      ? prisma.position.findUnique({
          where: { id: parsedPositionId },
          select: { name: true },
        })
      : null,
    getPrimaryBpomAddress(),
    loadBpomLogoBuffer(),
  ]);

  const positionLabel = posRecord?.name ?? "Semua Jabatan";
  const statusLabel = status && status !== "all" ? status : "Semua Status";
  const periodeLabel =
    startDateStr === endDateStr
      ? formatDateId(startDateStr)
      : `${formatDateId(startDateStr)} s.d. ${formatDateId(endDateStr)}`;
  const printed = getPrintedDateWib();

  const hadirCount = attendances.filter((a) => a.status === "HADIR").length;
  const terlambatCount = attendances.filter(
    (a) => a.status === "TERLAMBAT"
  ).length;
  const wfhCount = attendances.filter((a) => a.isWfh).length;
  const dinasCount = attendances.filter(
    (a) =>
      a.isOutsideRadius &&
      !a.isWfh &&
      (a.status === "HADIR" || a.status === "TERLAMBAT")
  ).length;

  const safeBaseName = `Monitoring-Absensi-BBPOM-Palembang-${startDateStr}-sd-${endDateStr}`;

  if (format === "pdf") {
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
    const marginX = 14;

    applyPdfKopSurat({
      doc,
      logoBuffer,
      siteAddress,
      marginX,
    });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 42, 51);
    doc.text(
      "LAPORAN MONITORING & DATA HARIAN ABSENSI",
      pageWidth / 2,
      40.5,
      { align: "center" }
    );

    doc.setFillColor(238, 248, 251);
    doc.setDrawColor(191, 234, 242);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, 43.5, pageWidth - marginX * 2, 13, 2, 2, "FD");

    doc.setFontSize(8.2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 107, 127);
    doc.text(`Periode : ${periodeLabel}`, marginX + 4, 48.5);
    doc.text(`Jabatan : ${positionLabel}`, marginX + 115, 48.5);
    doc.text(`Status : ${statusLabel}`, marginX + 195, 48.5);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Total Data : ${attendances.length}   |   Hadir : ${hadirCount}   |   Terlambat : ${terlambatCount}`,
      marginX + 4,
      53.7
    );
    doc.text(
      `WFH : ${wfhCount}   |   Dinas Luar : ${dinasCount}`,
      marginX + 115,
      53.7
    );
    doc.text(`Dicetak : ${printed.dateTime}`, marginX + 195, 53.7);

    const bodyRows = attendances.map((r, idx) => {
      const workMins = calculateWorkMinutes(r.checkInTime, r.checkOutTime);
      return [
        String(idx + 1),
        formatShortDate(r.date),
        r.user.nik,
        r.user.name,
        r.user.position?.name ?? "-",
        getShiftLabel(r.user.position?.name, r.shift?.name),
        formatTimeWib(r.checkInTime),
        formatTimeWib(r.checkOutTime),
        workMins > 0 ? formatDuration(workMins) : "-",
        r.status,
        getLocationModeLabel(r),
        getDeviceAndNotesLabel(r),
      ];
    });

    autoTable(doc, {
      startY: 60,
      margin: { left: marginX, right: marginX, bottom: 18 },
      head: [
        [
          "No",
          "Tanggal",
          "NIK",
          "Nama Karyawan",
          "Jabatan",
          "Shift",
          "Masuk",
          "Pulang",
          "Durasi",
          "Status",
          "Lokasi / Mode",
          "Perangkat & Catatan",
        ],
      ],
      body:
        bodyRows.length > 0
          ? bodyRows
          : [
              [
                {
                  content: "Tidak ada data absensi pada rentang filter ini.",
                  colSpan: 12,
                  styles: { halign: "center" as const },
                },
              ],
            ],
      foot:
        bodyRows.length > 0
          ? [
              [
                {
                  content: `TOTAL: ${attendances.length} DATA   •   HADIR: ${hadirCount}   •   TERLAMBAT: ${terlambatCount}   •   WFH: ${wfhCount}   •   DINAS: ${dinasCount}`,
                  colSpan: 12,
                  styles: { halign: "left" as const },
                },
              ],
            ]
          : undefined,
      showFoot: "lastPage",
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.5,
        cellPadding: 2,
        lineColor: [212, 236, 242],
        lineWidth: 0.25,
        textColor: [15, 42, 51],
        valign: "middle",
        overflow: "linebreak",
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
        textColor: [0, 107, 127],
        fontStyle: "bold",
        lineColor: [0, 124, 146],
        lineWidth: 0.35,
      },
      alternateRowStyles: {
        fillColor: [244, 250, 252],
      },
      // Total width = 8+18+28+34+22+24+14+14+15+19+28+45 = 269mm (exact A4 landscape printable width)
      columnStyles: {
        0: { halign: "center", cellWidth: 8 },
        1: { halign: "center", cellWidth: 18 },
        2: { halign: "center", cellWidth: 28 },
        3: { halign: "left", cellWidth: 34, fontStyle: "bold" },
        4: { halign: "left", cellWidth: 22, textColor: [0, 124, 146], fontStyle: "bold" },
        5: { halign: "left", cellWidth: 24 },
        6: { halign: "center", cellWidth: 14 },
        7: { halign: "center", cellWidth: 14 },
        8: { halign: "center", cellWidth: 15, fontStyle: "bold" },
        9: { halign: "center", cellWidth: 19, fontStyle: "bold" },
        10: { halign: "left", cellWidth: 28 },
        11: { halign: "left", cellWidth: 45 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 9) {
          const val = String(data.cell.raw || "");
          if (val === "HADIR") data.cell.styles.textColor = [4, 120, 87];
          else if (val === "TERLAMBAT") data.cell.styles.textColor = [180, 83, 9];
          else if (val === "IZIN" || val === "SAKIT" || val === "CUTI") {
            data.cell.styles.textColor = [3, 105, 161];
          } else if (val === "LIBUR") {
            data.cell.styles.textColor = [190, 18, 60];
          } else if (val === "ALPHA") {
            data.cell.styles.textColor = [100, 116, 139];
          }
        }
      },
    });

    applyPdfSignatureAndFooter({
      doc,
      marginX,
      dateOnly: printed.dateOnly,
      footerTitle: `Balai Besar POM di Palembang  •  Monitoring Absensi (${periodeLabel})`,
    });

    const buffer = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeBaseName}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Excel (.xlsx)
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Balai Besar POM di Palembang";
  workbook.created = new Date();

  const ws = workbook.addWorksheet("Monitoring Absensi", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2,
      },
    },
    views: [{ showGridLines: true }],
  });

  ws.columns = [
    { key: "no", width: 6 },
    { key: "tanggal", width: 13 },
    { key: "nik", width: 21 },
    { key: "name", width: 31 },
    { key: "position", width: 19 },
    { key: "shift", width: 23 },
    { key: "checkIn", width: 13 },
    { key: "checkOut", width: 13 },
    { key: "duration", width: 13 },
    { key: "status", width: 14 },
    { key: "mode", width: 32 },
    { key: "notes", width: 36 },
  ];

  const totalCols = 12;
  applyExcelKopSurat({
    ws,
    totalCols,
    siteAddress,
  });

  ws.getRow(6).height = 10;

  ws.mergeCells(7, 1, 7, totalCols);
  ws.getRow(7).height = 25;
  const titleCell = ws.getCell(7, 1);
  titleCell.value = "LAPORAN MONITORING & DATA HARIAN ABSENSI";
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

  ws.mergeCells(8, 1, 8, totalCols);
  ws.getRow(8).height = 20;
  const subCell = ws.getCell(8, 1);
  subCell.value = `Periode: ${periodeLabel}   |   Jabatan: ${positionLabel}   |   Status: ${statusLabel}`;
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

  ws.mergeCells(9, 1, 9, totalCols);
  ws.getRow(9).height = 19;
  const metaCell = ws.getCell(9, 1);
  metaCell.value = `Total Data: ${attendances.length}   •   Hadir: ${hadirCount}   •   Terlambat: ${terlambatCount}   •   WFH: ${wfhCount}   •   Dinas Luar: ${dinasCount}   •   Dicetak: ${printed.dateTime}`;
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
    for (let c = 1; c <= totalCols; c++) {
      ws.getRow(r).getCell(c).border = {
        top: r === 7 ? { style: "thin", color: { argb: "FFBFEAF2" } } : undefined,
        bottom:
          r === 9 ? { style: "thin", color: { argb: "FFBFEAF2" } } : undefined,
        left: c === 1 ? { style: "thin", color: { argb: "FFBFEAF2" } } : undefined,
        right:
          c === totalCols
            ? { style: "thin", color: { argb: "FFBFEAF2" } }
            : undefined,
      };
    }
  }

  ws.getRow(10).height = 10;

  const headers = [
    "No",
    "Tanggal",
    "NIK",
    "Nama Karyawan",
    "Jabatan",
    "Shift",
    "Jam Masuk",
    "Jam Pulang",
    "Durasi",
    "Status",
    "Lokasi / Mode",
    "Perangkat & Catatan",
  ];
  const headerRow = ws.getRow(11);
  headerRow.height = 32;
  headers.forEach((label, idx) => {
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
      horizontal: idx >= 2 && idx <= 5 ? "left" : "center",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF00687A" } },
      bottom: { style: "medium", color: { argb: "FF005868" } },
      left: { style: "thin", color: { argb: "FF00687A" } },
      right: { style: "thin", color: { argb: "FF00687A" } },
    };
  });

  attendances.forEach((r, idx) => {
    const row = ws.getRow(12 + idx);
    row.height = 23;
    const rowFill: ExcelJS.Fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: idx % 2 === 1 ? "FFF4FAFC" : "FFFFFFFF" },
    };
    const workMins = calculateWorkMinutes(r.checkInTime, r.checkOutTime);

    const vals: Array<string | number> = [
      idx + 1,
      formatShortDate(r.date),
      r.user.nik,
      r.user.name,
      r.user.position?.name ?? "-",
      getShiftLabel(r.user.position?.name, r.shift?.name),
      formatTimeWib(r.checkInTime),
      formatTimeWib(r.checkOutTime),
      workMins > 0 ? formatDuration(workMins) : "-",
      r.status,
      getLocationModeLabel(r),
      getDeviceAndNotesLabel(r),
    ];

    vals.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      cell.fill = rowFill;

      let textColor = "FF0F2A33";
      let isBold = colIdx === 3 || colIdx === 8 || colIdx === 9;
      if (colIdx === 4) {
        textColor = "FF007C92";
        isBold = true;
      } else if (colIdx === 9) {
        if (r.status === "HADIR") textColor = "FF047857";
        else if (r.status === "TERLAMBAT") textColor = "FFB45309";
        else textColor = "FF0369A1";
      } else if (colIdx === 11 && r.isDeviceMismatch) {
        textColor = "FFB91C1C";
        isBold = true;
      }

      cell.font = {
        name: colIdx === 2 ? "Consolas" : "Calibri",
        size: 10,
        bold: isBold,
        color: { argb: textColor },
      };

      if (colIdx === 2) cell.numFmt = "@";

      cell.alignment = {
        vertical: "middle",
        horizontal:
          colIdx === 3 || colIdx === 4 || colIdx === 5 || colIdx === 10 || colIdx === 11
            ? "left"
            : "center",
        wrapText: colIdx === 11,
      };

      cell.border = {
        top: { style: "thin", color: { argb: "FFDCEFF4" } },
        bottom: { style: "thin", color: { argb: "FFDCEFF4" } },
        left: { style: "thin", color: { argb: "FFDCEFF4" } },
        right: { style: "thin", color: { argb: "FFDCEFF4" } },
      };
    });
  });

  const totalRowNum = 12 + attendances.length;
  ws.mergeCells(totalRowNum, 1, totalRowNum, totalCols);
  const totalRow = ws.getRow(totalRowNum);
  totalRow.height = 26;
  totalRow.getCell(1).value =
    `TOTAL DATA: ${attendances.length}   |   HADIR: ${hadirCount}   |   TERLAMBAT: ${terlambatCount}   |   WFH: ${wfhCount}   |   DINAS LUAR: ${dinasCount}`;

  for (let c = 1; c <= totalCols; c++) {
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
      color: { argb: "FF006B7F" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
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
    startCol: 10,
    endCol: 12,
    dateOnly: printed.dateOnly,
  });

  const out = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(Buffer.from(out)), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeBaseName}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
