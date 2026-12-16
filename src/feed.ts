import { useEffect, useState } from "react";
import { blank, db, type Case } from "./data";
import { scope } from "./offline";

type Published = {
  id: string;
  district: string;
  status: "active" | "found";
  posted_at: string;
  last_date: string | null;
  last_time: string | null;
  poster: string | null;
  cover: string | null;
};
type Snapshot = { version: number; time: number; items: Published[] };
const ttl = 6 * 60 * 60 * 1000;
const cacheKey = "polaris-feed-v7-" + scope;
const columns = "id,district,status,posted_at,last_date,last_time,poster,cover";
async function cached(write?: Snapshot): Promise<Snapshot | undefined> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(cacheKey, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("public");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const store = req.result,
        tx = store.transaction("public", "readwrite"),
        table = tx.objectStore("public");
      const read = table.get("snapshot");
      let snapshot: Snapshot | undefined;
      read.onsuccess = () => {
        snapshot = read.result;
        if (write && (!snapshot || write.time >= snapshot.time)) {
          table.put(write, "snapshot");
          snapshot = write;
        }
        if (snapshot && Date.now() - snapshot.time >= ttl) {
          table.delete("snapshot");
          snapshot = undefined;
        }
      };
      tx.oncomplete = () => {
        store.close();
        resolve(snapshot);
      };
      tx.onabort = () => {
        store.close();
        reject(tx.error);
      };
    };
  });
}
export function card(row: Published): Case {
  const active = row.status === "active";
  const lines = active ? row.poster?.trim().split(/\r?\n/) || [] : [];
  return {
    ...blank,
    id: row.id,
    district: row.district,
    status: row.status,
    created_at: row.posted_at,
    name: lines[0] || "",
    place: lines[1]?.replace(row.district + " · ", "") || "",
    description: lines.slice(1).join("\n"),
    date: active ? row.last_date || "" : row.posted_at.slice(0, 10),
    details: { time: active ? row.last_time || "" : "" },
    photo: active ? row.cover || "" : "",
    poster_text: active ? row.poster : null,
  };
}
export function useFeed(online: boolean) {
  const [snapshot, show] = useState<Snapshot>(),
    [failed, fail] = useState(false),
    [retry, bump] = useState(0);
  const [stored, store] = useState(true);
  useEffect(() => {
    const client = db;
    if (!client) return;
    let live = true,
      running = false,
      pending = false,
      last: Snapshot | undefined;
    let controller: AbortController | undefined;
    const sync = async () => {
      if (!online || !live || document.hidden) return;
      if (running) {
        pending = true;
        return;
      }
      running = true;
      controller = new AbortController();
      const signal = controller.signal;
      const timeout = setTimeout(() => controller?.abort(), 20000);
      try {
        const clock = await client
          .from("polaris_feed_clock")
          .select("version")
          .abortSignal(signal)
          .single();
        if (clock.error || !clock.data) throw Error("clock");
        const version = Number(clock.data.version);
        const time = Date.now();
        const items: Published[] = last?.version === version ? last.items : [];
        if (last?.version !== version) {
          for (let from = 0; ; from += 25) {
            const { data, error } = await client
              .from("polaris_feed")
              .select(columns)
              .order("posted_at", { ascending: false })
              .order("id")
              .range(from, from + 24)
              .abortSignal(signal);
            if (error || !data) throw Error("feed");
            items.push(...(data as Published[]));
            if (data.length < 25) break;
          }
          const end = await client
            .from("polaris_feed_clock")
            .select("version")
            .abortSignal(signal)
            .single();
          if (end.error || !end.data) throw Error("clock");
          if (Number(end.data.version) !== version) {
            pending = true;
            return;
          }
        }
        if (!live) return;
        const next = { version, time, items };
        const persist = last?.version !== version || time - last.time > 60000;
        if (persist) {
          last = next;
          void cached(next)
            .then(() => {
              if (live) store(true);
            })
            .catch(() => {
              if (live) store(false);
            });
        }
        show(next);
        fail(false);
      } catch {
        if (live) fail(true);
      } finally {
        clearTimeout(timeout);
        running = false;
        if (pending && live) {
          pending = false;
          void sync();
        }
      }
    };
    void cached()
      .then((s) => {
        if (live && s && !last)
          show((old) => (old && old.time > s.time ? old : s));
      })
      .catch(() => {
        if (live) store(false);
      });
    void sync();
    const channel = online
      ? client
          .channel("demo-feed-v7")
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "polaris_feed_clock" },
            sync,
          )
          .subscribe((status) => {
            if (status === "SUBSCRIBED") void sync();
          })
      : null;
    const timer = setInterval(() => {
      show((s) => (s && Date.now() - s.time >= ttl ? undefined : s));
      void sync();
    }, 15000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      live = false;
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      if (channel) void client.removeChannel(channel);
    };
  }, [online, retry]);
  return { snapshot, failed, stored, refresh: () => bump((n) => n + 1) };
}
