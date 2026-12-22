import { prisma } from "@/lib/prisma";

export const DEFAULT_AUTH_BANNER_URL = "/assets/gambar-login.jpg";

export interface BrandingSettings {
  authBannerUrl: string;
  customBannerUrl: string | null;
  defaultBannerUrl: string;
  isCustom: boolean;
  updatedAt: string | null;
}

export async function getBrandingSettings(): Promise<BrandingSettings> {
  try {
    const row = await prisma.appBrandingSetting.findUnique({
      where: { id: 1 },
    });
    const custom = row?.authBannerUrl?.trim() || null;
    return {
      authBannerUrl: custom || DEFAULT_AUTH_BANNER_URL,
      customBannerUrl: custom,
      defaultBannerUrl: DEFAULT_AUTH_BANNER_URL,
      isCustom: Boolean(custom),
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
    };
  } catch {
    return {
      authBannerUrl: DEFAULT_AUTH_BANNER_URL,
      customBannerUrl: null,
      defaultBannerUrl: DEFAULT_AUTH_BANNER_URL,
      isCustom: false,
      updatedAt: null,
    };
  }
}
