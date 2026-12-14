import { signedIn, json } from "../../../lib/guard.js";
import { memberStatus, isOwner } from "../../../lib/roles.js";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await signedIn();
  if (!u)
    return json({ signedIn: false, canEdit: false, isOwner: false, status: "none", id: "", email: "", name: "" });
  const status = await memberStatus(u.email);
  return json({
    signedIn: true,
    canEdit: status === "approved",
    isOwner: isOwner(u.email),
    status,
    id: u.email,
    email: u.email,
    name: u.name || u.email,
  });
}
