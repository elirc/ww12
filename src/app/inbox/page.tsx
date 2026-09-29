import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { InboxPageClient } from "@/components/inbox/inbox-page-client";
import { getSessionFromToken } from "@/lib/auth/session";
import { SESSION_COOKIE_NAME } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const cookieStore = await cookies();
  const session = await getSessionFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/login");
  }

  return <InboxPageClient viewer={session} />;
}
