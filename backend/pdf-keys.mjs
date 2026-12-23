export const isPdfKey = (key) =>
  typeof key === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(key);

export function pdfKeys(library) {
  const keys = new Set();
  const add = (key) => {
    if (isPdfKey(key)) keys.add(key);
  };
  for (const key of Object.keys(library?.adventures ?? {})) add(key);
  for (const [id, run] of Object.entries(library?.books ?? {})) {
    add(run?.adventureId ?? id);
    add(run?.sheetKey);
  }
  for (const character of Object.values(library?.characters ?? {})) {
    add(character?.sheetKey);
  }
  return keys;
}
