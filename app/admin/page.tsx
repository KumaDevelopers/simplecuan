import { redirect } from "next/navigation";
import { pageIdentity } from "../../server/member-auth";
import Admin from "../../components/sc-admin";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{tab?: string}> }) {
  const identity = await pageIdentity();
  if (!identity) redirect("/masuk");
  if (identity.role !== "admin") redirect("/");
  const { tab } = await searchParams;
  return <Admin user={identity} initialTab={tab === "prediksi" || tab === "members" ? tab : "signals"} />;
}
