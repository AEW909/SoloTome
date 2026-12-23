import { neon } from "@neondatabase/serverless";
import { AwsClient } from "aws4fetch";

const env = process.env;
const reply = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
export default {
  async fetch(request) {
    if (request.method !== "POST") return reply({}, 405);
    const cookie = request.headers.get("cookie");
    if (!cookie) return reply({}, 401);
    const session = await fetch(env.NEON_AUTH_BASE_URL + "/get-session", {
      headers: { cookie },
    });
    if (!session.ok) return reply({}, 401);
    const { user } = (await session.json()) || {};
    if (!user?.id) return reply({}, 401);
    const owner = user.id;
    const { op, key, revision, payload, account } = await request.json();
    if ((op !== "read" || account) && account !== owner) return reply({}, 401);
    if (op === "upload" || op === "download") {
      if (!/^[a-f0-9-]{36}$/.test(key)) return reply({}, 400);
      const aws = new AwsClient({
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
        region: env.AWS_REGION,
        service: "s3",
      });
      const url =
        env.AWS_ENDPOINT_URL_S3 +
        "/books/" +
        owner +
        "/" +
        key +
        ".pdf?X-Amz-Expires=600";
      const signed = await aws.sign(url, {
        method: op === "upload" ? "PUT" : "GET",
        aws: { signQuery: true },
      });
      return reply({ url: signed.url });
    }
    const sql = neon(env.DATABASE_URL);
    if (op === "read") {
      const [row] =
        await sql`select revision,payload from public.tome_library where owner_id=${owner}`;
      return reply({
        user: { id: owner, email: user.email },
        revision: 0,
        ...row,
      });
    }
    if (op !== "save" || !payload?.books || !Number.isSafeInteger(revision))
      return reply({}, 400);
    const json = JSON.stringify(payload);
    if (json.length > 1500000) return reply({}, 413);
    const [row] =
      revision === 0
        ? await sql`insert into public.tome_library(owner_id,payload) values(${owner},${json}::jsonb) on conflict do nothing returning revision`
        : await sql`update public.tome_library set payload=${json}::jsonb,revision=revision+1,updated_at=now() where owner_id=${owner} and revision=${revision} returning revision`;
    return row ? reply(row) : reply({}, 409);
  },
};
