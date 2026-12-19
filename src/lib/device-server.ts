import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const DEVICE_COOKIE_NAME = "absensi_device_id";

export interface IncomingDeviceInfo {
  deviceId: string;
  deviceFingerprint: string;
  deviceName: string;
}

export interface DeviceEvaluationResult {
  isDeviceMismatch: boolean;
  isOwnedByOther: boolean;
  deviceOwnerUserId: number | null;
  deviceOwnerName: string | null;
  deviceOwnerNik: string | null;
  deviceMismatchNote: string | null;
  boundNow: boolean;
}

export function extractDeviceInfo(
  body: Record<string, unknown> | null | undefined,
  cookieDeviceId?: string | null
): IncomingDeviceInfo {
  const nested =
    body && typeof body.device === "object" && body.device !== null
      ? (body.device as Record<string, unknown>)
      : null;

  const rawId =
    nested?.deviceId ?? body?.deviceId ?? cookieDeviceId ?? "";
  const rawFingerprint =
    nested?.deviceFingerprint ?? body?.deviceFingerprint ?? "";
  const rawName = nested?.deviceName ?? body?.deviceName ?? "";

  return {
    deviceId: String(rawId ?? "").trim().slice(0, 100),
    deviceFingerprint: String(rawFingerprint ?? "").trim().slice(0, 128),
    deviceName: String(rawName ?? "").trim().slice(0, 150),
  };
}

/**
 * Mengevaluasi perangkat karyawan saat login, buka halaman /m/*, atau absen:
 * - Jika belum terikat & perangkat bebas -> kunci ke perangkat ini.
 * - Jika perangkat dimiliki karyawan lain -> isOwnedByOther = true (wajib logout, tidak bisa absen).
 * - Jika memakai perangkat baru/berbeda yang belum terdaftar -> isDeviceMismatch = true, isOwnedByOther = false (boleh absen, terlihat di Admin).
 */
export async function evaluateAndBindEmployeeDevice(params: {
  userId: number;
  role: Role;
  device: IncomingDeviceInfo;
}): Promise<DeviceEvaluationResult> {
  const { userId, role, device } = params;

  if (role !== "OUTSOURCING") {
    return {
      isDeviceMismatch: false,
      isOwnedByOther: false,
      deviceOwnerUserId: null,
      deviceOwnerName: null,
      deviceOwnerNik: null,
      deviceMismatchNote: null,
      boundNow: false,
    };
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      boundDeviceId: true,
      boundDeviceFingerprint: true,
      boundDeviceName: true,
    },
  });

  if (!currentUser) {
    return {
      isDeviceMismatch: false,
      isOwnedByOther: false,
      deviceOwnerUserId: null,
      deviceOwnerName: null,
      deviceOwnerNik: null,
      deviceMismatchNote: null,
      boundNow: false,
    };
  }

  const tokenOwner = device.deviceId
    ? await prisma.user.findFirst({
        where: {
          boundDeviceId: device.deviceId,
          id: { not: userId },
          role: "OUTSOURCING",
        },
        select: { id: true, name: true, nik: true },
      })
    : null;

  let uniqueFingerprintOwner: { id: number; name: string; nik: string } | null =
    null;

  if (!tokenOwner && device.deviceFingerprint) {
    const fpMatches = await prisma.user.findMany({
      where: {
        boundDeviceFingerprint: device.deviceFingerprint,
        id: { not: userId },
        role: "OUTSOURCING",
      },
      select: { id: true, name: true, nik: true },
      take: 2,
    });
    if (fpMatches.length === 1) {
      uniqueFingerprintOwner = fpMatches[0];
    }
  }

  // Kasus 1: Akun belum terikat ke perangkat mana pun
  if (!currentUser.boundDeviceId) {
    if (tokenOwner) {
      return {
        isDeviceMismatch: true,
        isOwnedByOther: true,
        deviceOwnerUserId: tokenOwner.id,
        deviceOwnerName: tokenOwner.name,
        deviceOwnerNik: tokenOwner.nik,
        deviceMismatchNote: `Memakai perangkat milik ${tokenOwner.name} (${tokenOwner.nik})`,
        boundNow: false,
      };
    }

    if (uniqueFingerprintOwner) {
      return {
        isDeviceMismatch: true,
        isOwnedByOther: true,
        deviceOwnerUserId: uniqueFingerprintOwner.id,
        deviceOwnerName: uniqueFingerprintOwner.name,
        deviceOwnerNik: uniqueFingerprintOwner.nik,
        deviceMismatchNote: `Diduga memakai perangkat milik ${uniqueFingerprintOwner.name} (${uniqueFingerprintOwner.nik})`,
        boundNow: false,
      };
    }

    if (!device.deviceId) {
      return {
        isDeviceMismatch: true,
        isOwnedByOther: false,
        deviceOwnerUserId: null,
        deviceOwnerName: null,
        deviceOwnerNik: null,
        deviceMismatchNote: "Identitas perangkat tidak terbaca dari browser",
        boundNow: false,
      };
    }

    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          boundDeviceId: device.deviceId,
          boundDeviceFingerprint: device.deviceFingerprint || null,
          boundDeviceName: device.deviceName || null,
          deviceBoundAt: new Date(),
        },
      });

      return {
        isDeviceMismatch: false,
        isOwnedByOther: false,
        deviceOwnerUserId: null,
        deviceOwnerName: null,
        deviceOwnerNik: null,
        deviceMismatchNote: null,
        boundNow: true,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const racedOwner = await prisma.user.findFirst({
          where: { boundDeviceId: device.deviceId, id: { not: userId } },
          select: { id: true, name: true, nik: true },
        });
        return {
          isDeviceMismatch: true,
          isOwnedByOther: Boolean(racedOwner),
          deviceOwnerUserId: racedOwner?.id ?? null,
          deviceOwnerName: racedOwner?.name ?? null,
          deviceOwnerNik: racedOwner?.nik ?? null,
          deviceMismatchNote: racedOwner
            ? `Memakai perangkat milik ${racedOwner.name} (${racedOwner.nik})`
            : "Perangkat sudah terikat ke akun lain",
          boundNow: false,
        };
      }
      throw error;
    }
  }

  // Kasus 2: Akun sudah terikat dan cocok dengan deviceId saat ini
  if (device.deviceId && device.deviceId === currentUser.boundDeviceId) {
    if (
      (!currentUser.boundDeviceFingerprint && device.deviceFingerprint) ||
      (!currentUser.boundDeviceName && device.deviceName)
    ) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          boundDeviceFingerprint:
            currentUser.boundDeviceFingerprint ||
            device.deviceFingerprint ||
            null,
          boundDeviceName:
            currentUser.boundDeviceName || device.deviceName || null,
        },
      });
    }

    return {
      isDeviceMismatch: false,
      isOwnedByOther: false,
      deviceOwnerUserId: null,
      deviceOwnerName: null,
      deviceOwnerNik: null,
      deviceMismatchNote: null,
      boundNow: false,
    };
  }

  // Kasus 3: Akun sudah terikat ke perangkat lain — cek apakah HP saat ini milik karyawan lain
  if (tokenOwner) {
    return {
      isDeviceMismatch: true,
      isOwnedByOther: true,
      deviceOwnerUserId: tokenOwner.id,
      deviceOwnerName: tokenOwner.name,
      deviceOwnerNik: tokenOwner.nik,
      deviceMismatchNote: `Memakai perangkat milik ${tokenOwner.name} (${tokenOwner.nik})`,
      boundNow: false,
    };
  }

  if (uniqueFingerprintOwner) {
    return {
      isDeviceMismatch: true,
      isOwnedByOther: true,
      deviceOwnerUserId: uniqueFingerprintOwner.id,
      deviceOwnerName: uniqueFingerprintOwner.name,
      deviceOwnerNik: uniqueFingerprintOwner.nik,
      deviceMismatchNote: `Diduga memakai perangkat milik ${uniqueFingerprintOwner.name} (${uniqueFingerprintOwner.nik})`,
      boundNow: false,
    };
  }

  // Kasus 4: Perangkat berbeda / belum terdaftar di akun siapa pun -> BISA ABSEN tapi tercatat di Admin
  return {
    isDeviceMismatch: true,
    isOwnedByOther: false,
    deviceOwnerUserId: null,
    deviceOwnerName: null,
    deviceOwnerNik: null,
    deviceMismatchNote: device.deviceName
      ? `Menggunakan perangkat berbeda (${device.deviceName})`
      : "Menggunakan perangkat baru / berbeda dari perangkat terdaftar",
    boundNow: false,
  };
}