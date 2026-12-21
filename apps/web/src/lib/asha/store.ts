import { catalog, type Operation } from "./contract";

export type Encounter = {
  id: string; created_at: string; scenario_id: string; catalog_version: string; rule_version: string;
  referral: "draft" | Operation["referral"]; revision: number; queue: Operation[];
  attempted?: boolean;
  error?: "retry" | "conflict" | "unsupported";
};
export type Workspace = { capability: string; records: Encounter[] };
const dbName = "nabz-asha-v1";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("workspace");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("Storage blocked"));
  });
}
function empty(): Workspace {
  return { capability: Array.from(crypto.getRandomValues(new Uint8Array(32)), v => v.toString(16).padStart(2, "0")).join(""), records: [] };
}
// All mutations read and write within the same transaction, including concurrent tabs.
export async function change(action: (state: Workspace) => void = () => {}): Promise<Workspace> {
  const db = await open();
  try {
    return await new Promise<Workspace>((resolve, reject) => {
      const tx = db.transaction("workspace", "readwrite");
      const store = tx.objectStore("workspace");
      const request = store.get("state");
      let state: Workspace;
      request.onsuccess = () => {
        try {
          state = request.result ?? empty();
          action(state);
          store.put(state, "state");
        } catch (error) { tx.abort(); reject(error); }
      };
      tx.oncomplete = () => resolve(state);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export function createDraft(state: Workspace, scenario_id: string) {
  if (state.records.length >= 250) throw new Error("Workspace capacity reached");
  state.records.unshift({ id: crypto.randomUUID(), created_at: new Date().toISOString(), scenario_id,
    catalog_version: catalog.version, rule_version: catalog.rule_version, referral: "draft", revision: 0, queue: [] });
}
export function enqueue(record: Encounter, referral: Operation["referral"]) {
  record.referral = referral;
  record.revision++;
  record.queue.push({ encounter_id: record.id, operation_id: crypto.randomUUID(), revision: record.revision,
    simulated: true, created_at: record.created_at, scenario_id: record.scenario_id,
    catalog_version: record.catalog_version, rule_version: record.rule_version, referral });
}
