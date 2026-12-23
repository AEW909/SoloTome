import { cloud, transfer } from "./sync.js";
const db = await new Promise((resolve, reject) => {
  let req = indexedDB.open("soloTome", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("files");
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
function store(key, value) {
  return new Promise((resolve, reject) => {
    let tx = db.transaction("files", value ? "readwrite" : "readonly"),
      s = tx.objectStore("files");
    let req = value ? s.put(value, key) : s.get(key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
// Some WebKit builds can read a selected file but cannot persist its Blob handle.
async function cache(key, value) {
  if (!value) {
    const hit = await store(key);
    return hit instanceof ArrayBuffer
      ? new Blob([hit], { type: "application/pdf" })
      : hit;
  }
  try {
    await store(key, value);
  } catch (error) {
    if (error.name === "QuotaExceededError") throw error;
    await store(key, await value.arrayBuffer());
  }
}
const accountKey = (key) => (cloud ? cloud.user.id + ":" + key : key);
export const coverCache = (key, value) =>
  store(accountKey("cover:" + key), value);
export async function file(
  key,
  value,
  label = "adventure",
  background = false,
) {
  if (!key) return null;
  if (!cloud) return cache(key, value);
  const local = accountKey(key);
  if (!value) {
    const hit = await cache(local);
    if (hit) return hit;
  }
  const blob = await transfer(key, value, label, background);
  await cache(local, blob).catch(() => {});
  return blob;
}
