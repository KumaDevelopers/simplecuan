import { redirect } from "next/navigation";
import { pageIdentity } from "../../server/member-auth";
import Terminal from "../../components/terminal";

export default async function Chart({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!await pageIdentity()) {
    const params = await searchParams;
    const query = new URLSearchParams();
    for (const key of ["symbol", "tf", "signals", "library", "add", "editor", "edit"]) {
      if (typeof params[key] === "string") query.set(key, params[key]);
    }
    const target = query.size ? "/chart?" + query.toString() : "/chart";
    redirect("/masuk?next=" + encodeURIComponent(target));
  }
  return <Terminal />;
}
