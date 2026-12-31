import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { requireAdmin, requireAdminOrEksekutif } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const positionId = searchParams.get("positionId");
  const siteId = searchParams.get("siteId");
  const status = searchParams.get("status"); // active | inactive | all

  const where: Prisma.UserWhereInput = {
    role: "OUTSOURCING",
  };

  if (positionId && positionId !== "all") {
    const pid = Number(positionId);
    if (!Number.isInteger(pid) || pid <= 0) {
      return NextResponse.json(
        { error: "Filter jabatan tidak valid." },
        { status: 400 }
      );
    }
    where.positionId = pid;
  }
  if (siteId && siteId !== "all") {
    const sid = Number(siteId);
    if (!Number.isInteger(sid) || sid <= 0) {
      return NextResponse.json(
        { error: "Filter lokasi tidak valid." },
        { status: 400 }
      );
    }
    where.siteId = sid;
  }
  if (status === "active") {
    where.isActive = true;
  } else if (status === "inactive") {
    where.isActive = false;
  }
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { nik: { contains: search } },
      { email: { contains: search } },
    ];
  }

  const rawUsers = await prisma.user.findMany({
    where,
    select: {
      id: true,
      nik: true,
      name: true,
      gender: true,
      avatarUrl: true,
      email: true,
      phone: true,
      role: true,
      companyName: true,
      boundDeviceId: true,
      boundDeviceName: true,
      deviceBoundAt: true,
      pwaInstalledAt: true,
      pwaPlatform: true,
      isActive: true,
      positionId: true,
      siteId: true,
      shiftId: true,
      position: { select: { id: true, name: true } },
      site: { select: { id: true, name: true } },
      shift: { select: { id: true, name: true, startTime: true, endTime: true } },
      createdAt: true,
    },
    orderBy: [{ position: { name: "asc" } }, { name: "asc" }],
  });

  const users = rawUsers.map(({ boundDeviceId, ...u }) => ({
    ...u,
    hasBoundDevice: Boolean(boundDeviceId),
  }));

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const nik = String(body.nik ?? "").trim();
    const name = String(body.name ?? "").trim();
    const rawGender = body.gender ? String(body.gender) : null;
    if (
      rawGender !== null &&
      rawGender !== "LAKI_LAKI" &&
      rawGender !== "PEREMPUAN"
    ) {
      return NextResponse.json(
        { error: "Jenis kelamin tidak valid." },
        { status: 400 }
      );
    }
    const gender = rawGender as "LAKI_LAKI" | "PEREMPUAN" | null;
    const email = body.email ? String(body.email).trim().toLowerCase() : null;
    const phone = body.phone ? String(body.phone).trim() : null;
    const companyName = body.companyName
      ? String(body.companyName).trim()
      : "Dapensi Trio Usaha";
    const positionId = body.positionId ? Number(body.positionId) : null;
    const siteId = body.siteId ? Number(body.siteId) : null;
    const shiftId = body.shiftId ? Number(body.shiftId) : null;
    const rawPassword = String(body.password ?? "bbpom123");

    if (!nik || !name) {
      return NextResponse.json(
        { error: "NIK dan Nama Lengkap wajib diisi." },
        { status: 400 }
      );
    }

    if (rawPassword.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi minimal 6 karakter." },
        { status: 400 }
      );
    }

    if (
      (positionId !== null && (!Number.isInteger(positionId) || positionId <= 0)) ||
      (siteId !== null && (!Number.isInteger(siteId) || siteId <= 0)) ||
      (shiftId !== null && (!Number.isInteger(shiftId) || shiftId <= 0))
    ) {
      return NextResponse.json(
        { error: "Jabatan, lokasi penempatan, atau shift tidak valid." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const created = await prisma.user.create({
      data: {
        nik,
        name,
        gender,
        email,
        phone,
        passwordHash,
        role: "OUTSOURCING",
        companyName,
        positionId,
        siteId,
        shiftId,
        isActive: true,
      },
      include: {
        position: true,
        site: true,
        shift: true,
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "NIK atau Email sudah terdaftar pada karyawan lain." },
        { status: 400 }
      );
    }
    console.error("Create user error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan karyawan." },
      { status: 500 }
    );
  }
}
