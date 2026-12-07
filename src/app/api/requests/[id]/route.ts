import { currentUser, fail, ok } from "@/lib/http";
import { getRequest } from "@/lib/service";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return ok(getRequest(currentUser(req), id));
  } catch (e) {
    return fail(e);
  }
}
