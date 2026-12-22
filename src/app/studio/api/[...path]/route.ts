/** The admin API: /<ADMIN_PATH>/api/… (rewritten here by the proxy). See src/server/http.ts. */
import { db } from "@/db/client";
import { dispatch } from "@/server/http";
import { ROUTES } from "@/server/routes";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ path: string[] }> };

async function handle(req: Request, { params }: Params) {
  const { path } = await params;
  return dispatch(req, path.join("/"), ROUTES, db);
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
