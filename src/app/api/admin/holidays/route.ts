import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import { getWibDateString, parseValidDateOnly } from "@/lib/time";
import {
  cleanAutoAlphaOnHolidayDates,
  syncYearHolidays,
} from "@/lib/holiday-sync";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const currentYear = Number(getWibDateString(new Date()).slice(0, 4));
  const rawYear = Number(request.nextUrl.searchParams.get("year") ?? currentYear);
  const year =
    Number.isInteger(rawYear) && rawYear >= 2020 && rawYear <= 2100
      ? rawYear
      : currentYear;

  await syncYearHolidays(year, false);

  const holidays = await prisma.publicHoliday.findMany({
    where: { year },
    orderBy: { date: "asc" },
  });

  return NextResponse.json({
    year,
    holidays: holidays.map((h) => ({
      id: h.id,
      date: h.date.toISOString().slice(0, 10),
      name: h.name,
      source: h.source,
      isActive: h.isActive,
      year: h.year,
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const currentYear = Number(getWibDateString(new Date()).slice(0, 4));

    if (body.action === "SYNC") {
      const targetYear = Number(body.year ?? currentYear);
      const year =
        Number.isInteger(targetYear) && targetYear >= 2020 && targetYear <= 2100
          ? targetYear
          : currentYear;

      const syncedCount = await syncYearHolidays(year, true);
      const removedAlphaCount = await cleanAutoAlphaOnHolidayDates();
      const holidays = await prisma.publicHoliday.findMany({
        where: { year },
        orderBy: { date: "asc" },
      });

      return NextResponse.json({
        success: true,
        syncedCount,
        removedAlphaCount,
        message: `Sinkronisasi tahun ${year} selesai (${syncedCount} pembaruan dari API, ${removedAlphaCount} ALPHA otomatis dibersihkan).`,
        holidays: holidays.map((h) => ({
          id: h.id,
          date: h.date.toISOString().slice(0, 10),
          name: h.name,
          source: h.source,
          isActive: h.isActive,
          year: h.year,
        })),
      });
    }

    const dateStr = String(body.date ?? "").trim();
    const name = String(body.name ?? "").trim().slice(0, 180);
    const parsedDate = parseValidDateOnly(dateStr);

    if (!parsedDate) {
      return NextResponse.json(
        { error: "Format tanggal tidak valid (YYYY-MM-DD)." },
        { status: 400 }
      );
    }
    if (!name) {
      return NextResponse.json(
        { error: "Nama / keterangan hari libur wajib diisi." },
        { status: 400 }
      );
    }

    const year = Number(dateStr.slice(0, 4));
    const saved = await prisma.publicHoliday.upsert({
      where: { date: parsedDate },
      update: {
        name,
        source: "CUSTOM",
        isActive: true,
        year,
      },
      create: {
        date: parsedDate,
        name,
        source: "CUSTOM",
        isActive: true,
        year,
      },
    });

    const removedAlphaCount = await cleanAutoAlphaOnHolidayDates([dateStr]);

    return NextResponse.json(
      {
        holiday: {
          id: saved.id,
          date: saved.date.toISOString().slice(0, 10),
          name: saved.name,
          source: saved.source,
          isActive: saved.isActive,
          year: saved.year,
        },
        removedAlphaCount,
        message: `Libur khusus BBPOM "${name}" (${dateStr}) berhasil ditambahkan.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Save public holiday error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan data hari libur." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
    }

    const data: { isActive?: boolean; name?: string } = {};
    if (body.isActive !== undefined) {
      data.isActive = Boolean(body.isActive);
    }
    if (body.name !== undefined) {
      const trimmed = String(body.name).trim().slice(0, 180);
      if (!trimmed) {
        return NextResponse.json(
          { error: "Keterangan hari libur tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.name = trimmed;
    }

    const updated = await prisma.publicHoliday.update({
      where: { id },
      data,
    });

    let removedAlphaCount = 0;
    if (updated.isActive) {
      removedAlphaCount = await cleanAutoAlphaOnHolidayDates([
        updated.date.toISOString().slice(0, 10),
      ]);
    }

    return NextResponse.json({
      holiday: {
        id: updated.id,
        date: updated.date.toISOString().slice(0, 10),
        name: updated.name,
        source: updated.source,
        isActive: updated.isActive,
        year: updated.year,
      },
      removedAlphaCount,
    });
  } catch (error) {
    console.error("Update public holiday error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui hari libur." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.publicHoliday.findUnique({
      where: { id },
      select: { id: true, source: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Data hari libur tidak ditemukan." },
        { status: 404 }
      );
    }

    if (existing.source !== "CUSTOM") {
      await prisma.publicHoliday.update({
        where: { id },
        data: { isActive: false },
      });
    } else {
      await prisma.publicHoliday.delete({ where: { id } });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete public holiday error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus data hari libur." },
      { status: 500 }
    );
  }
}
