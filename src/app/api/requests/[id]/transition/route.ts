import { currentUser, fail, ok, parseBody } from "@/lib/http";
import { transitionSchema } from "@/lib/schemas";
import { transitionRequest } from "@/lib/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = currentUser(req);
    const { id } = await ctx.params;
    const { action } = await parseBody(req, transitionSchema);
    return ok(transitionRequest(user, id, action));
  } catch (e) {
    return fail(e);
  }
}
