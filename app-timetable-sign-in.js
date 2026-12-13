(() => {
  const timetable = "https://khalsa-timetable-mobile.umakanth-jopwer.chatgpt.site";
  const bridge = "https://sqgytgudepsgucpkecbl.supabase.co/functions/v1/syllabus-timetable-sso";
  const pendingKey = "khalsa-school-sign-in";
  const showReportsKey = "khalsa-show-linked-report";
  const open = document.querySelector("#reports .page-head");
  const login = document.querySelector("#loginScreen .login-card");
  const shell = document.getElementById("appShell");

  function statusPanel(destination) {
    const panel = document.createElement("div");
    const message = document.createElement("p");
    message.setAttribute("role","status");
    message.className = "muted";
    panel.append(message);
    destination.append(panel);
    return {panel,message};
  }

  window.startTimetableSignIn = async () => {
    if (!open || !login || !shell) return;
    const back = document.createElement("a");
    back.className = "top-btn";
    back.href = timetable;
    back.textContent = "Back to timetable";
    open.append(back);

    const landing = new URL(location.href);
    const callback = new URLSearchParams(landing.hash.slice(1));
    const mark = value => sessionStorage.setItem(showReportsKey, value);
    const strip = () => history.replaceState(history.state,"",location.pathname);
    const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
    const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));

    async function start(action) {
      const verifier = random(), state = random();
      const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier));
      sessionStorage.setItem(pendingKey,JSON.stringify({action,verifier,state}));
      const url = new URL("/api/auth/syllabus/authorize",timetable);
      url.search = new URLSearchParams({state,challenge:encode(new Uint8Array(digest))}).toString();
      location.assign(url);
    }

    function showReports() {
      if (!currentUser || shell.classList.contains("hidden")) return false;
      showView("reports");
      return true;
    }

    function setupLink() {
      const landingNotice = statusPanel(login);
      landingNotice.message.textContent = "Sign in to your existing tracker account once to link it to the timetable.";
      const reportNotice = statusPanel(open);
      reportNotice.message.textContent = "Link the tracker account shown here to the timetable account you signed into.";
      const button = document.createElement("button");
      button.className = "top-btn";
      button.textContent = "Link these accounts";
      button.type = "button";
      reportNotice.panel.append(button);
      button.addEventListener("click",async () => {
        button.disabled = true;
        try { await start("link"); }
        catch { reportNotice.message.textContent = "The link could not be started. Please try again."; button.disabled = false; }
      });
      if (showReports()) return;
      const observer = new MutationObserver(() => { if (showReports()) observer.disconnect(); });
      observer.observe(shell,{attributes:true,attributeFilter:["class"]});
    }

    if (landing.searchParams.get("from") === "timetable") {
      strip();
      try { await start("open"); }
      catch { statusPanel(login).message.textContent = "Shared sign-in could not start. Open the report again from the timetable."; }
      return;
    }
    if (callback.has("sso_code") || callback.has("sso_error")) {
      strip();
      let pending;
      try { pending = JSON.parse(sessionStorage.getItem(pendingKey) || "null"); } catch {}
      sessionStorage.removeItem(pendingKey);
      try {
        if (!pending || pending.state !== callback.get("state")) throw new Error("Sign-in could not be verified. Open the report again from the timetable.");
        if (callback.has("sso_error")) throw new Error("Your timetable session expired. Sign in to the timetable and open the report again.");
        const response = await fetch(bridge,{
          method:"POST",
          headers:{"Content-Type":"application/json",...(pending.action==="link" ? {Authorization:`Bearer ${remoteToken()}`} : {})},
          body:JSON.stringify({action:pending.action,verifier:pending.verifier,code:callback.get("sso_code")}),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Shared sign-in failed.");
        if (data.needsLink) { setupLink(); return; }
        if (data.token) localStorage.setItem(REMOTE_TOKEN_KEY,data.token);
        mark(data.linked ? "linked" : "open");
        location.reload();
      } catch (error) {
        statusPanel(login).message.textContent = error.message;
        statusPanel(open).message.textContent = error.message;
      }
      return;
    }

    const marker = sessionStorage.getItem(showReportsKey);
    if (marker) {
      sessionStorage.removeItem(showReportsKey);
      if (marker === "linked") statusPanel(open).message.textContent = "Accounts linked. You can open this report from the timetable with one sign-in.";
      if (!showReports()) {
        const observer = new MutationObserver(() => { if (showReports()) observer.disconnect(); });
        observer.observe(shell,{attributes:true,attributeFilter:["class"]});
      }
    }
  };
})();
