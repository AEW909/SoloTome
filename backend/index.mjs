import { neon } from "@neondatabase/serverless";
import { AwsClient } from "aws4fetch";
import { isPdfKey, pdfKeys } from "./pdf-keys.mjs";

const env = process.env;
const objectUrl = (owner, key) =>
  env.AWS_ENDPOINT_URL_S3 +
  "/books/" +
  encodeURIComponent(owner) +
  "/" +
  key +
  ".pdf";
const storage = () =>
  new AwsClient({
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    region: env.AWS_REGION,
    service: "s3",
    retries: 0,
  });

// Keep a tombstone after successful cleanup so an older save cannot revive a dead link.
async function cleanPdfs(sql, owner, deleted) {
  const pending = Object.keys(deleted).filter(
    (key) => deleted[key] && isPdfKey(key),
  );
  if (!pending.length) return 0;
  const aws = storage();
  const results = await Promise.allSettled(
    pending.slice(0, 8).map(async (key) => {
      const response = await aws.fetch(objectUrl(owner, key), {
        method: "DELETE",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok && response.status !== 404)
        throw Error("Storage deletion returned " + response.status);
      return key;
    }),
  );
  const removed = results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
  if (removed.length) {
    const completed = JSON.stringify(
      Object.fromEntries(removed.map((key) => [key, false])),
    );
    await sql`update public.tome_library set pdf_deletions = pdf_deletions || ${completed}::jsonb where owner_id=${owner}`;
  }
  return pending.length - removed.length;
}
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
    const sql = neon(env.DATABASE_URL);
    if (op === "upload" || op === "download") {
      if (!isPdfKey(key)) return reply({}, 400);
      const [state] =
        await sql`select pdf_deletions ? ${key} as deleted from public.tome_library where owner_id=${owner}`;
      if (state?.deleted) return reply({}, 410);
      const signed = await storage().sign(
        objectUrl(owner, key) + "?X-Amz-Expires=600",
        {
          method: op === "upload" ? "PUT" : "GET",
          aws: { signQuery: true },
        },
      );
      return reply({ url: signed.url });
    }
    if (op === "read") {
      const [row] =
        await sql`select revision,payload,pdf_deletions from public.tome_library where owner_id=${owner}`;
      const pendingDeletes = row
        ? await cleanPdfs(sql, owner, row.pdf_deletions).catch(() => 1)
        : 0;
      return reply({
        user: { id: owner, email: user.email },
        revision: row?.revision ?? 0,
        payload: row?.payload,
        pendingDeletes,
      });
    }
    if (op !== "save" || !payload?.books || !Number.isSafeInteger(revision))
      return reply({}, 400);
    const json = JSON.stringify(payload);
    if (json.length > 1500000) return reply({}, 413);
    if (revision === 0) {
      const [row] =
        await sql`insert into public.tome_library(owner_id,payload) values(${owner},${json}::jsonb) on conflict do nothing returning revision`;
      return row ? reply(row) : reply({}, 409);
    }
    const [before] =
      await sql`select payload,pdf_deletions from public.tome_library where owner_id=${owner} and revision=${revision}`;
    if (!before) return reply({}, 409);
    const remaining = pdfKeys(payload);
    if ([...remaining].some((key) => Object.hasOwn(before.pdf_deletions, key)))
      return reply({}, 410);
    const orphaned = [...pdfKeys(before.payload)].filter(
      (key) => !remaining.has(key),
    );
    const pending = JSON.stringify(
      Object.fromEntries(orphaned.map((key) => [key, true])),
    );
    // Record cleanup in the same revision update as the deletion. A failed save never deletes anything.
    const [row] =
      await sql`update public.tome_library set payload=${json}::jsonb, pdf_deletions=pdf_deletions || ${pending}::jsonb, revision=revision+1,updated_at=now() where owner_id=${owner} and revision=${revision} returning revision,pdf_deletions`;
    if (!row) return reply({}, 409);
    const pendingDeletes = await cleanPdfs(sql, owner, row.pdf_deletions).catch(
      () => 1,
    );
    return reply({ revision: row.revision, pendingDeletes });
  },
};
