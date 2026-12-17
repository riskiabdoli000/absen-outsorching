import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { error: "Koordinat tidak valid." },
      { status: 400 }
    );
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&accept-language=id&addressdetails=1`;

    const res = await fetch(url, {
      headers: {
        "User-Agent": "AbsensiOutsourcingBBPOM/1.0 (admin@dapensi.co.id)",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json({ address: null });
    }

    const data = await res.json();
    const addr = data.address ?? {};

    const parts = [
      addr.road || addr.pedestrian || addr.residential || addr.amenity || addr.building,
      addr.neighbourhood || addr.suburb || addr.village || addr.hamlet,
      addr.city_district || addr.district || addr.subdistrict,
      addr.city || addr.town || addr.county || addr.regency,
      addr.state,
      addr.postcode,
    ].filter(Boolean);

    const formatted =
      parts.length > 0
        ? parts.join(", ")
        : typeof data.display_name === "string"
          ? data.display_name
          : null;

    return NextResponse.json({ address: formatted });
  } catch {
    return NextResponse.json({ address: null });
  }
}
