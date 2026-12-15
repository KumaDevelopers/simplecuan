import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageSession } from "../../server/member-auth";
import Terminal from "../../components/terminal";

export const metadata: Metadata = { title: "Chart | SimpleCuan", robots: { index: false, follow: false } };

export default async function Chart({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const state=await pageSession();
  if(state.reason==='expired') redirect('/paket?reason=expired');
  if (!state.user || state.reason) {
    const params = await searchParams;
    const query = new URLSearchParams();
    for (const key of ["symbol", "tf", "signals", "library", "add", "editor", "edit"]) {
      if (typeof params[key] === "string") query.set(key, params[key]);
    }
    const target = query.size ? "/chart?" + query.toString() : "/chart";
    redirect("/masuk?next=" + encodeURIComponent(target)+(state.reason?"&session="+encodeURIComponent(state.reason):""));
  }
  return <Terminal />;
}
