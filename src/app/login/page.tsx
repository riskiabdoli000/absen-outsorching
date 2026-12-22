import { getBrandingSettings } from "@/lib/branding";
import AuthFlowScreen from "@/components/AuthFlowScreen";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const branding = await getBrandingSettings();

  return (
    <AuthFlowScreen
      initialMode="login"
      bannerUrl={branding.authBannerUrl}
    />
  );
}
