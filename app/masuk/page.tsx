import type { Metadata } from "next";
import Login from "../../components/sc-login";
export const metadata: Metadata = { title: "Masuk | SimpleCuan", robots: { index: false, follow: false } };

export default function LoginPage() {
  return <Login />;
}
