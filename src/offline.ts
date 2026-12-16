import { useEffect, useRef, useState } from "react";
import { db, save, type Case } from "./data";
import { resubmit } from "./coord";
import type { Translate } from "./questions";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const scope = url || "local";
export const networkError = (e: any) =>
  /fetch|network|internet|load failed|timeout|abort/i.test(e?.message || "");
export function useNetwork() {
  const [sms, allowSms] = useState<boolean>();
  const [online, set] = useState(navigator.onLine),
    [checking, check] = useState(false),
    [restored, notify] = useState(false);
  const seq = useRef(0),
    prev = useRef(navigator.onLine);
  function change(ok: boolean) {
    if (!prev.current && ok) notify(true);
    if (!ok) notify(false);
    prev.current = ok;
    set(ok);
  }
  async function retry() {
    const n = ++seq.current;
    if (!db) {
      change(navigator.onLine);
      return;
    }
    check(true);
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url + "/auth/v1/settings", {
        headers: { apikey: key },
        cache: "no-store",
        signal: controller.signal,
      });
      const settings =
        res.ok && res.headers.get("content-type")?.includes("json")
          ? await res.json()
          : null;
      if (n === seq.current) {
        change(!!settings);
        if (typeof settings?.external?.phone === "boolean")
          allowSms(settings.external.phone);
      }
    } catch {
      if (n === seq.current) change(false);
    } finally {
      clearTimeout(timer);
      if (n === seq.current) check(false);
    }
  }
  useEffect(() => {
    const lost = () => {
      seq.current++;
      change(false);
      check(false);
    };
    const focus = () => {
      if (!document.hidden) void retry();
    };
    addEventListener("offline", lost);
    addEventListener("online", retry);
    addEventListener("polaris-down", lost);
    document.addEventListener("visibilitychange", focus);
    if (navigator.onLine) void retry();
    let ticks = 0;
    const interval = setInterval(() => {
      ticks++;
      if (!document.hidden && (!prev.current || ticks % 4 === 0)) void retry();
    }, 15000);
    return () => {
      seq.current++;
      clearInterval(interval);
      removeEventListener("offline", lost);
      removeEventListener("polaris-down", lost);
      removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", focus);
    };
  }, []);
  useEffect(() => {
    if (restored) {
      const h = setTimeout(() => notify(false), 6000);
      return () => clearTimeout(h);
    }
  }, [restored]);
  return { online, checking, retry, restored, sms };
}
export function markDown() {
  dispatchEvent(new Event("polaris-down"));
}

type Job = {
  id: string;
  owner: string;
  created: number;
  data: Case;
  revision?: number;
  blocked?: boolean;
  ended?: boolean;
};
let connection: Promise<IDBDatabase> | undefined;
function openStore() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("polaris-outbox-" + scope, 1);
      req.onupgradeneeded = () =>
        req.result
          .createObjectStore("jobs", { keyPath: ["owner", "id"] })
          .createIndex("owner", "owner");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        connection = undefined;
        reject(req.error);
      };
    });
  return connection;
}
async function transact<T>(
  mode: IDBTransactionMode,
  op: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const storage = await openStore();
  return new Promise<T>((resolve, reject) => {
    const tx = storage.transaction("jobs", mode),
      req = op(tx.objectStore("jobs"));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
const list = (owner: string) =>
  transact<Job[]>("readonly", (s) => s.index("owner").getAll(owner));
const erase = (job: Job) =>
  transact("readwrite", (s) => s.delete([job.owner, job.id]));
// Confirm the same owner and UUID after a lost response. Never issue a second UUID.
async function deliver(job: Job) {
  if (!db) return;
  const { data, revision } = job;
  const session = await db.auth.getSession();
  if (session.data.session?.user.id !== job.owner) throw Error("session");
  try {
    if (revision === undefined) await save(data);
    else await resubmit({ ...data, revision }, data);
  } catch (e: any) {
    if (networkError(e)) throw e;
    if (
      e.code !== "23505" &&
      e.code !== "P0801" &&
      !(revision !== undefined && e.code === "P0001")
    )
      throw e;
    const result = await db
      .from("polaris_cases")
      .select("*")
      .eq("owner", job.owner)
      .eq("id", job.id)
      .maybeSingle();
    if (result.error) throw result.error;
    const row = result.data;
    if (!row) throw e;
    if (
      revision !== undefined &&
      (row.revision !== revision + 1 ||
        row.status !== "new" ||
        ![
          "name",
          "contact",
          "place",
          "photo",
          "date",
          "description",
          "age",
          "district",
        ].every((k) => row[k] === data[k as keyof Case]) ||
        !Object.keys(data.details || {}).every(
          (k) => row.details?.[k] === data.details?.[k],
        ))
    )
      throw e;
  }
}
export function useOutbox(
  uid: string,
  online: boolean,
  t: Translate,
  onDelivered: () => void,
) {
  const [items, show] = useState<Job[]>([]),
    [sending, busy] = useState(false),
    [notice, say] = useState("");
  const active = useRef(uid);
  active.current = uid;
  const connected = useRef(online);
  connected.current = online;
  const lock = useRef(false),
    again = useRef(false);
  const storageError = t(
    "Нет доступа к очереди. Проверьте свободное место и разрешения браузера.",
    "Сактоо жеткиликсиз. Бош орунду текшериңиз.",
  );
  async function reload() {
    const jobs = (await list(uid)).sort((a, b) => a.created - b.created);
    if (uid === active.current) show(jobs);
    return jobs;
  }
  async function flush(manual = false) {
    if (!uid || !db || active.current !== uid) return;
    if (lock.current) {
      again.current = true;
      return;
    }
    lock.current = true;
    busy(true);
    try {
      for (const job of await reload()) {
        if (!connected.current || active.current !== uid || !navigator.onLine)
          break;
        if (job.blocked && !manual) continue;
        try {
          // A stalled upload can finish late. A retry always uses the same ID/revision.
          let timer: ReturnType<typeof setTimeout> | undefined;
          try {
            await Promise.race([
              deliver(job),
              new Promise<never>((_, reject) => {
                timer = setTimeout(
                  () => reject(Error("Upload timeout")),
                  45000,
                );
              }),
            ]);
          } finally {
            clearTimeout(timer);
          }
        } catch (e: any) {
          if (
            networkError(e) ||
            /gateway|unavailable|service temporarily/i.test(e.message)
          ) {
            markDown();
            break;
          }
          if (e.message === "session") break;
          await transact("readwrite", (s) =>
            s.put({ ...job, blocked: true, ended: e.code === "P0801" }),
          );
          continue;
        }
        await erase(job);
        if (uid === active.current) {
          say(
            t("Получение подтверждено", "Кабыл алынды") +
              " · №" +
              job.id.slice(0, 8),
          );
          onDelivered();
        }
      }
      await reload();
    } catch {
      if (active.current === uid) say(storageError);
    } finally {
      busy(false);
      lock.current = false;
      if (again.current) {
        again.current = false;
        void latest.current();
      }
    }
  }
  const latest = useRef(flush);
  latest.current = flush;
  useEffect(() => {
    show([]);
    say("");
  }, [uid]);
  useEffect(() => {
    if (!db || !uid) return;
    const sync = () => {
      if (!document.hidden) void flush();
    };
    sync();
    const interval = setInterval(sync, 20000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [uid, online]);
  async function enqueue(data: Case, revision?: number) {
    if (!uid || data.owner !== uid || uid !== active.current)
      throw Error(t("Войдите снова", "Кайра кириңиз"));
    const job: Job = {
      owner: uid,
      id: data.id,
      data,
      revision,
      created: Date.now(),
    };
    try {
      await transact("readwrite", (s) => s.add(job));
    } catch (e: any) {
      throw Error(
        e.name === "ConstraintError"
          ? t("Заявка уже в очереди", "Арыз кезекте")
          : storageError,
      );
    }
    if (active.current !== uid) return;
    say("");
    show((old) => [...old.filter((x) => x.id !== job.id), job]);
    void flush();
  }
  async function cancel(job: Job) {
    if (
      lock.current ||
      !confirm(
        t(
          "Убрать из очереди на этом устройстве? Уже полученная сервером заявка сохранится.",
          "Кезектен өчүрөсүзбү? Сервер кабыл алган арыз сакталат.",
        ),
      )
    )
      return;
    try {
      await erase(job);
      await reload();
    } catch {
      say(storageError);
    }
  }
  return {
    items: items.filter((x) => x.owner === uid),
    sending,
    notice,
    enqueue,
    cancel,
    flush,
  };
}

export async function hasPending(uid: string) {
  return (await list(uid)).length > 0;
}
export function clearPersonalDrafts(uid: string) {
  if (!uid) return;
  try {
    for (const key of Object.keys(localStorage)) {
      if (
        key.startsWith("polaris:draft:" + uid) ||
        key.startsWith("polaris:short:" + scope + ":" + uid + ":")
      )
        localStorage.removeItem(key);
    }
  } catch {
    /* Browser storage can be disabled independently of the server. */
  }
}
