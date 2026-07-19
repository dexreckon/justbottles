import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireSession() {
  const session = await auth();
  if (!session?.user) return null;
  return session;
}

export async function requireAdminSession() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") return null;
  return session;
}

/**
 * Like requireSession, but also confirms the logged-in user still exists in
 * the database. A browser can hold a valid-looking session for a user that
 * was since deleted (e.g. after an admin cleans up old accounts) — writes
 * that reference session.user.id as a foreign key would otherwise fail with
 * a confusing generic error instead of telling the worker to re-login.
 */
export async function requireActiveWorkerSession() {
  const session = await auth();
  if (!session?.user) {
    return { session: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true },
  });
  if (!user) {
    return {
      session: null,
      error: NextResponse.json(
        {
          error:
            "Your account is no longer active on this device. Please sign out and sign back in.",
        },
        { status: 401 }
      ),
    };
  }
  return { session, error: null };
}
