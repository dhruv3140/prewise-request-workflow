import { currentUser, fail, ok, parseBody } from "@/lib/http";
import { createRequestSchema } from "@/lib/schemas";
import { createRequest, listRequests } from "@/lib/service";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  try {
    return ok(listRequests(currentUser(req)));
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = currentUser(req);
    const input = await parseBody(req, createRequestSchema);
    return ok(createRequest(user, input), 201);
  } catch (e) {
    return fail(e);
  }
}
