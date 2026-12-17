import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AuthFlowScreen from "@/components/AuthFlowScreen";

export default async function HomePage() {
  const session = await getSession();
  if (session) {
    if (session.role === "ADMIN") {
      redirect("/admin");
    }
    redirect("/m");
  }

  return <AuthFlowScreen initialMode="welcome" />;
}
