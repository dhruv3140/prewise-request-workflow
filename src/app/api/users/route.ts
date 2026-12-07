import { ok } from "@/lib/http";
import { listUsers } from "@/lib/service";

export const dynamic = "force-dynamic";

/** Demo users (no real auth). Pass a user's id in the x-user-id header. */
export function GET() {
  return ok(listUsers());
}
