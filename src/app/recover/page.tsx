import { redirect } from "next/navigation";

/**
 * There is no separate recovery flow any more: signing in with a one-time
 * code is the way back into an account, and "Sign out other devices" in
 * Settings is what evicts anyone else. Old links land on the sign-in page.
 */
export default function RecoveryPage() {
  redirect("/signin");
}
