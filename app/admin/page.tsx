import { redirect } from "next/navigation";
import { pageSession } from "../../server/member-auth";
import Admin from "../../components/sc-admin";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{tab?: string}> }) {
  const state=await pageSession();
  if(state.reason==='expired') redirect('/paket?reason=expired');
  const identity=state.user;
  if (!identity || state.reason) redirect("/masuk"+(state.reason?"?session="+encodeURIComponent(state.reason):""));
  if (identity.role !== "admin") redirect("/");
  const { tab } = await searchParams;
  return <Admin user={identity} initialTab={tab === "prediksi" || tab === "members" ? tab : "signals"} />;
}
