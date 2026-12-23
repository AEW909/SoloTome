export const cloud = import.meta.env.PROD ? { revision: 0 } : null;
const main = document.querySelector("main");
let last, dirty, timer, pending, conflict, checking, status;
function report(text) {
  const el = document.querySelector("#sync");
  if (el) el.textContent = text;
}
function reportSaved(row) {
  report(
    row.pendingDeletes ? "Synced · PDF cleanup pending" : "Synced · Refresh",
  );
}
async function api(op, args = {}) {
  const response = await fetch("/api/tome", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, account: cloud.user?.id, ...args }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Object.assign(
      new Error(
        json.message ||
          {
            401: "Sign in again",
            409: "Newer save found",
            413: "Save is too large",
          }[response.status] ||
          "Could not connect. Please try again.",
      ),
      { code: response.status },
    );
  return json;
}
export function accountBar() {
  queueMicrotask(() => {
    const email = document.querySelector("#email");
    if (email) email.textContent = cloud.user.email;
  });
  return '<div class="row"><small id="email"></small><button data-act="logout">Sign out</button></div>';
}
function login(register = false) {
  main.innerHTML =
    '<section class="wrap login"><form><div class="brand"><img src="/tome-mark.svg" width="40" height="40" alt="">Solo Tome</div><h2>' +
    (register ? "Create account" : "Welcome back") +
    '</h2><label>Email<input type="email" name="email" required autocomplete="email"></label><label>Password<input type="password" name="password" minlength="8" required autocomplete="' +
    (register ? "new" : "current") +
    '" placeholder="At least 8 characters"></label><button class="primary">' +
    (register ? "Create account" : "Sign in") +
    '</button><p role="alert"></p><button type="button" class="ghost">' +
    (register ? "Already registered? Sign in" : "Create an account") +
    "</button>" +
    (register
      ? ""
      : '<button type="button" class="ghost" id="forgot">Forgot password?</button>') +
    "</form></section>";
  main.querySelector(".ghost").onclick = () => login(!register);
  const forgot = main.querySelector("#forgot");
  if (forgot) forgot.onclick = () => passwordRecovery();
  main.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const button = e.submitter;
    button.disabled = true;
    try {
      await api(
        register ? "register" : "login",
        Object.fromEntries(new FormData(e.target)),
      );
      await api("read");
      location.reload();
    } catch (err) {
      main.querySelector("p").textContent = err.message;
      button.disabled = false;
    }
  };
}
function passwordRecovery({ token, expired } = {}) {
  main.innerHTML =
    '<section class="wrap login"><form><div class="brand"><img src="/tome-mark.svg" width="40" height="40" alt="">Solo Tome</div><h2>' +
    (token ? "Choose a new password" : "Reset password") +
    "</h2>" +
    (token
      ? '<label>New password<input type="password" name="password" required minlength="8" autocomplete="new-password"></label>'
      : '<label>Email<input type="email" name="email" required autocomplete="email"></label>') +
    '<button class="primary">' +
    (token ? "Save new password" : "Send reset link") +
    '</button><p role="status"></p><button type="button" class="ghost">Back to sign in</button></form></section>';
  const form = main.querySelector("form");
  const status = form.querySelector("p");
  if (expired)
    status.textContent =
      "This reset link has expired or is invalid. Request a new one below.";
  form.querySelector(".ghost").onclick = () => login();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = e.submitter;
    const values = Object.fromEntries(new FormData(form));
    button.disabled = true;
    try {
      if (token) {
        await api("resetPassword", { token, password: values.password });
        login();
        main.querySelector("p").textContent =
          "Password updated. Sign in with your new password.";
      } else {
        await api("forgotPassword", { email: values.email });
        status.textContent =
          "If an account exists for that address, you’ll receive a reset link.";
        form.reset();
      }
    } catch {
      status.textContent = token
        ? "Could not reset the password. The link may have expired. Request a new one and try again."
        : "Could not request a reset link. Please try again.";
    } finally {
      button.disabled = false;
    }
  };
}
const stash = () => "tome-pending:" + cloud.user.id;
export async function connect(start) {
  const params = new URLSearchParams(location.search);
  if (params.get("reset") === "1") {
    const token = params.get("token");
    history.replaceState(null, "", location.pathname);
    return passwordRecovery({ token, expired: !token });
  }
  try {
    const row = await api("read");
    cloud.user = row.user;
    cloud.revision = row.revision;
    const saved = JSON.parse(localStorage.getItem(stash()) || "null");
    const payload = row.payload || { books: {} };
    last = JSON.stringify(payload);
    status = document.createElement("button");
    status.id = "sync";
    status.dataset.act = "refresh";
    document.body.append(status);
    reportSaved(row);
    if (saved && JSON.stringify(saved.payload) !== last) {
      if (saved.revision !== row.revision) {
        resolveConflict();
        return;
      }
      sync(saved.payload);
    } else localStorage.removeItem(stash());
    await start(saved?.payload || payload);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", () =>
      document.hidden ? flush() : refresh(),
    );
    setInterval(() => {
      if (!document.hidden && !document.querySelector("dialog[open]"))
        refresh();
    }, 45000);
  } catch (err) {
    if (err.code === 401 && !cloud.user) return login();
    main.innerHTML =
      '<div class="wrap login"><div><h2>Library unavailable</h2><p></p><button>Retry</button></div></div>';
    main.querySelector("p").textContent = err.message;
    main.querySelector("button").onclick = () => location.reload();
  }
}
function resolveConflict(canKeep = true) {
  conflict = true;
  const dlg = document.createElement("dialog");
  dlg.innerHTML =
    (canKeep
      ? "<h2>Two saves found</h2><p>Another device changed your library. Choosing a version replaces the other library and can remove PDFs it no longer references.</p>"
      : "<h2>A PDF was deleted</h2><p>This device’s save refers to a PDF that has been permanently deleted. Load the cloud library to continue.</p>") +
    '<button class="primary">Use cloud version</button>' +
    (canKeep ? "<br><button>Keep this device’s version</button>" : "");
  document.body.append(dlg);
  dlg.showModal();
  dlg.oncancel = (e) => e.preventDefault();
  dlg.firstElementChild.nextElementSibling.nextElementSibling.onclick = () => {
    localStorage.removeItem(stash());
    location.reload();
  };
  if (!canKeep) return;
  dlg.lastElementChild.onclick = async () => {
    const row = await api("read");
    const saved = JSON.parse(localStorage.getItem(stash()));
    localStorage.setItem(
      stash(),
      JSON.stringify({ ...saved, revision: row.revision }),
    );
    location.reload();
  };
}
export function sync(data) {
  const json = JSON.stringify(data);
  if (last === json || conflict) return;
  last = json;
  dirty = JSON.parse(json);
  localStorage.setItem(
    stash(),
    JSON.stringify({ revision: cloud.revision, payload: dirty }),
  );
  report("Saving…");
  clearTimeout(timer);
  timer = setTimeout(flush, 600);
}
async function flush() {
  if (pending) return pending;
  if (!dirty || conflict) return;
  pending = (async () => {
    try {
      while (dirty) {
        const payload = dirty;
        const row = await api("save", { revision: cloud.revision, payload });
        cloud.revision = row.revision;
        if (dirty === payload) {
          dirty = null;
          localStorage.removeItem(stash());
          reportSaved(row);
        } else
          localStorage.setItem(
            stash(),
            JSON.stringify({ revision: cloud.revision, payload: dirty }),
          );
      }
    } catch (err) {
      if (err.code === 409) resolveConflict();
      else if (err.code === 410) resolveConflict(false);
      else report(err.code === 401 ? "Sign in again" : "Unsynced · Retry");
    } finally {
      pending = null;
    }
  })();
  return pending;
}
export async function refresh() {
  if (checking || conflict || document.querySelector("dialog[open]")) return;
  checking = true;
  try {
    await flush();
    if (dirty) {
      if (status.textContent === "Sign in again") location.reload();
      return;
    }
    const row = await api("read");
    if (
      row.revision > cloud.revision &&
      !dirty &&
      !document.querySelector("dialog[open]")
    )
      location.reload();
    else if (!dirty) reportSaved(row);
  } catch (err) {
    if (err.code === 401) location.reload();
    else report("Offline · Retry");
  } finally {
    checking = false;
  }
}
export async function logout() {
  await flush();
  if (dirty) throw Error("Sync changes before signing out");
  await api("logout");
  location.reload();
}
export async function transfer(key, file, label, background = false) {
  if (background && !file) {
    const { url } = await api("download", { key });
    const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw Error("Could not download " + label);
    return response.blob();
  }
  if (file && file.size > 100 * 1024 * 1024)
    throw Error("Select a PDF under 100 MB");
  const panel =
    document.querySelector("dialog[open] #progress") ||
    document.createElement("div");
  const overlay = !panel.isConnected;
  if (overlay) {
    panel.className = "download";
    document.body.append(panel);
  }
  const title = document.createElement("strong"),
    meter = document.createElement("progress"),
    detail = document.createElement("small");
  title.textContent = (file ? "Uploading " : "Downloading ") + label;
  meter.setAttribute("aria-label", title.textContent);
  detail.textContent = "Connecting…";
  panel.replaceChildren(title, meter, detail);
  panel.scrollIntoView({ block: "nearest" });
  try {
    const { url } = await api(file ? "upload" : "download", { key });
    return await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const size = (n) => (n / 1000000).toFixed(1) + " MB";
      const update = ({ loaded, total, lengthComputable }) => {
        const bytes = lengthComputable ? total : file?.size;
        if (bytes) {
          meter.max = bytes;
          meter.value = loaded;
          detail.textContent =
            size(loaded) +
            " of " +
            size(bytes) +
            " · " +
            Math.floor((100 * loaded) / bytes) +
            "%";
          if (loaded >= bytes) detail.textContent += " · Finishing…";
        } else detail.textContent = size(loaded) + " received";
      };
      const fail = () =>
        reject(
          Error(
            "Could not transfer " +
              label +
              ". Check your connection and retry.",
          ),
        );
      xhr.open(file ? "PUT" : "GET", url);
      xhr.responseType = "blob";
      if (file) xhr.upload.onprogress = update;
      else xhr.onprogress = update;
      xhr.onerror = xhr.ontimeout = xhr.onabort = fail;
      xhr.timeout = 600000;
      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) return fail();
        meter.max = 1;
        meter.value = 1;
        detail.textContent = "Complete · Opening PDF…";
        resolve(file || xhr.response);
      };
      xhr.send(file || null);
    });
  } finally {
    if (overlay) panel.remove();
  }
}
