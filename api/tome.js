const base =
  "https://ep-dark-night-bo14fncn.neonauth.c-11.us-east-2.aws.neon.tech/neondb/auth";
const library =
  "https://br-plain-smoke-borr7oqa-library.compute.c-11.us-east-2.aws.neon.tech/";
const routes = {
  login: "sign-in/email",
  register: "sign-up/email",
  logout: "sign-out",
};
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const origin = "https://" + req.headers.host;
  if (
    req.method !== "POST" ||
    req.headers.origin !== origin ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    return res.status(403).json({});
  const { op, email, password } = req.body;
  const auth = Object.hasOwn(routes, op);
  const cookie = (req.headers.cookie || "")
    .split("; ")
    .filter((c) => /^[\w.-]*session_token=/.test(c))
    .join("; ");
  const body = auth
    ? op === "logout"
      ? {}
      : {
          email,
          password,
          ...(op === "register" ? { name: "Adventurer" } : {}),
        }
    : req.body;
  const response = await fetch(auth ? base + "/" + routes[op] : library, {
    method: "POST",
    headers: { "Content-Type": "application/json", origin, cookie },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (auth) {
    const cookies = response.headers
      .getSetCookie()
      .filter((c) => /^[\w.-]*session_token=/.test(c))
      .map(
        (c) =>
          c.split(";")[0] +
          "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=" +
          (op === "logout" ? 0 : 604800),
      );
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    return res.status(response.status).json({ message: data?.message });
  }
  return res.status(response.status).json(response.ok ? data : {});
}
