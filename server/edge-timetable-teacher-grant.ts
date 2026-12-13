import { authBranch, db } from "./edge-shared-branch-auth.ts";

const origin = "https://khalsa-timetable-mobile.umakanth-jopwer.chatgpt.site";
const branchId = "dd5a18a9-6df8-4e5e-a5c2-dda665a2aaca";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const respond = (data: object, status = 200) => new Response(JSON.stringify(data), {status, headers});
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
  .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const utf8 = new TextEncoder();

Deno.serve(async (request) => {
  if (request.headers.get("origin") !== origin) return respond({error:"Invalid application origin."}, 403);
  if (request.method === "OPTIONS") return new Response(null, {status: 204, headers});
  if (request.method !== "POST") return respond({error:"Method not allowed."}, 405);
  try {
    const session = await authBranch(request);
    if (!session) return respond({error:"Your Tracker session expired. Sign in again."}, 401);
    if (session.branchId !== branchId || !["Teacher", "HOD"].includes(session.user.role))
      return respond({error:"Use a Khalsa teacher or HOD account here. For timetable administration, choose Admin sign-in."}, 403);
    if (session.user.must_change_password)
      return respond({error:"Change your temporary password in Syllabus Tracker, then return here."}, 403);
    if (!session.user.teacher_id)
      return respond({error:"Ask the school administrator to link your Tracker account to your teacher record."}, 403);

    const {data: secret, error} = await db.rpc("timetable_teacher_grant_key");
    if (error || typeof secret !== "string" || !/^[a-f0-9]{64}$/.test(secret))
      throw new Error("Signing key is unavailable");
    const key = await crypto.subtle.importKey("raw", utf8.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    const grant = encode(utf8.encode(JSON.stringify({
      audience: origin, userId: session.user.id, teacherId: session.user.teacher_id,
      id: crypto.randomUUID(), expires: Date.now() + 60_000,
    })));
    const signature = await crypto.subtle.sign("HMAC", key, utf8.encode(grant));
    return respond({assertion: grant + "." + encode(new Uint8Array(signature))});
  } catch (error) {
    console.error("Timetable teacher grant failed", error instanceof Error ? error.message : "database error");
    return respond({error:"Syllabus Tracker could not start the timetable session. Please try again."}, 503);
  }
});
