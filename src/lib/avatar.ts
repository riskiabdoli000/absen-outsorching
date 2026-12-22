export function getAvatarImage(
  positionName: string | undefined | null,
  gender: "LAKI_LAKI" | "PEREMPUAN" | null | undefined,
  customAvatarUrl?: string | null
): string {
  if (customAvatarUrl && customAvatarUrl.trim()) {
    return customAvatarUrl;
  }
  const pos = (positionName || "").toLowerCase();
  if (pos.includes("front office")) {
    return "/assets/avatar/Front-Office.png";
  }
  if (pos.includes("cleaning")) {
    return gender === "PEREMPUAN"
      ? "/assets/avatar/Cleaning-Service-perempuan.png"
      : "/assets/avatar/Cleaning-Service-lakilaki.png";
  }
  if (pos.includes("security")) {
    return "/assets/avatar/security.png";
  }
  if (pos.includes("driver")) {
    return "/assets/avatar/driver.png";
  }
  return "/assets/avatar/Front-Office.png";
}
