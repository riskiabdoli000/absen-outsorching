import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getBrandingSettings } from "@/lib/branding";
import AuthFlowScreen from "@/components/AuthFlowScreen";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  if (session) {
    if (session.role === "ADMIN" || session.role === "EKSEKUTIF") {
      redirect("/admin");
    }
    redirect("/m");
  }

  const branding = await getBrandingSettings();

  return (
    <AuthFlowScreen
      initialMode="welcome"
      bannerUrl={branding.authBannerUrl}
    />
  );
}
