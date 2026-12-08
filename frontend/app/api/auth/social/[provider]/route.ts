import type { NextRequest } from "next/server";
import { issueSession } from "@/lib/server/auth-handlers";

/** POST /api/auth/social/google|apple {token, name?} -> { data: user } + httpOnly session cookie. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "google" && provider !== "apple") return Response.json({ message: "Not found." }, { status: 404 });
  return issueSession(request, `auth/social/${provider}`);
}
