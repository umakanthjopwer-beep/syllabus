import { authBranch, db, sha } from "./edge-shared-branch-auth.ts";

const trackerOrigin = "https://syllabuslagging.pages.dev";
const exchangeUrl = "https://khalsa-timetable-mobile.umakanth-jopwer.chatgpt.site/api/auth/syllabus/exchange";
const branchId = "dd5a18a9-6df8-4e5e-a5c2-dda665a2aaca";
const valid = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
const headers = {
  "Access-Control-Allow-Origin": trackerOrigin,
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "Vary": "Origin",
};
const result = (value: object, status = 200) => new Response(JSON.stringify(value), { status, headers });

Deno.serve(async (request) => {
  if (request.headers.get("origin") !== trackerOrigin) return result({error:"Invalid application origin."},403);
  if (request.method === "OPTIONS") return new Response(null,{ status:204, headers });
  if (request.method !== "POST") return result({error:"Method not allowed."},405);
  const input = await request.json().catch(()=>null);
  if (!valid(input?.code) || !valid(input?.verifier) || !["open","link"].includes(input?.action))
    return result({error:"Invalid sign-in request."},400);

  try {
    const linking = input.action === "link";
    const tracker = linking ? await authBranch(request) : null;
    if (linking && (!tracker || tracker.branchId !== branchId || tracker.user.must_change_password))
      return result({error:"Sign in to your existing Khalsa Syllabus Tracker account before linking."},401);

    const exchange = await fetch(exchangeUrl,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({code:input.code,verifier:input.verifier}),
      redirect:"error",
      signal:AbortSignal.timeout(8000),
    });
    if (!exchange.ok) return result({error:"The timetable sign-in expired. Open the report again from the timetable."},401);
    const grant = await exchange.json();
    if (!valid(grant.subject) || !Number.isSafeInteger(grant.expiresAt) || grant.expiresAt <= Date.now())
      return result({error:"Invalid timetable sign-in."},401);

    const directUserId = typeof grant.trackerUserId === "string" ? grant.trackerUserId : null;
    if (directUserId && linking) return result({error:"This teacher account already uses Syllabus Tracker sign-in."},409);
    const {data:link,error:lookupError} = await db.from("timetable_account_links").select("tracker_user_id")
      .eq("timetable_subject",grant.subject).maybeSingle();
    if (lookupError) throw lookupError;
    if (linking && tracker) {
      if (link && link.tracker_user_id !== tracker.user.id)
        return result({error:"This timetable account is already linked to a different Syllabus Tracker account."},409);
      if (!link) {
        const {error} = await db.from("timetable_account_links").insert({
          timetable_subject:grant.subject, tracker_user_id:tracker.user.id,
        });
        if (error?.code === "23505") return result({error:"An account link already exists. Open the report again to check it."},409);
        if (error) throw error;
      }
      return result({linked:true});
    }
    if (!directUserId && !link) return result({needsLink:true});

    const {data:user,error:userError} = await db.from("app_users").select("id")
      .eq("id",directUserId ?? link!.tracker_user_id).eq("branch_id",branchId).eq("access_enabled",true)
      .eq("must_change_password",false).maybeSingle();
    if (userError) throw userError;
    if (!user) return result({error:"The linked Syllabus Tracker account is unavailable. Check with the school administrator."},403);
    const {data:branch,error:branchError} = await db.from("branches").select("id").eq("id",branchId).eq("active",true).maybeSingle();
    if (branchError) throw branchError;
    if (!branch) return result({error:"The Khalsa Syllabus Tracker is unavailable."},403);

    const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
      .replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
    const expires_at = new Date(Math.min(grant.expiresAt,Date.now()+3_600_000)).toISOString();
    const {error:sessionError} = await db.from("app_sessions").insert({
      user_id:user.id,branch_id:branchId,token_hash:await sha(token),expires_at,
    });
    if (sessionError) throw sessionError;
    return result({token});
  } catch (error) {
    console.error("Timetable tracker sign-in failed.", error instanceof Error ? error.name : "database");
    return result({error:"Shared sign-in is temporarily unavailable. Open the report again to retry."},503);
  }
});
