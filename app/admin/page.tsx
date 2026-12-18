import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageSession } from "../../server/member-auth";
import Admin from "../../components/sc-admin";

export const metadata: Metadata = { title: "Admin | SimpleCuan", robots: { index: false, follow: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{tab?: string}> }) {
  const state=await pageSession();
  if(state.reason==='expired') redirect('/paket?reason=expired');
  const identity=state.user;
  if (!identity || state.reason) redirect("/masuk"+(state.reason?"?session="+encodeURIComponent(state.reason):""));
  if (identity.role !== "admin") redirect("/");
  const { tab } = await searchParams;
  return <Admin user={identity} initialTab={tab === "prediksi" || tab === "members" || tab === "support" || tab === "orlena" ? tab : "members"} />;
}
