import { db, type Case } from "./data";
export const codes = [
  "new",
  "clarify",
  "approved",
  "active",
  "found",
  "rejected",
  "closed",
];
export const status = [
  "На проверке",
  "Нужно уточнить",
  "Одобрено",
  "Активный поиск",
  "Найден",
  "Отклонено",
  "Завершено",
];
type Entry = {
  case_id: string;
  actor: string;
  action: string;
  body: string;
  created_at: string;
};
const localKey = "polaris-events-demo";
export async function events(): Promise<Entry[]> {
  if (!db) return JSON.parse(localStorage.getItem(localKey) || "[]");
  const log: Entry[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await db
      .from("polaris_events")
      .select("case_id,actor,action,body,created_at")
      .order("id", { ascending: false })
      .range(from, from + 499);
    if (error) throw error;
    log.push(...data);
    if (data.length < 500) return log;
  }
}
function when(v?: string) {
  return v
    ? new Date(v).toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Дата неизвестна";
}
function label(e: Entry) {
  if (e.action === "review")
    return e.body === "useful"
      ? "Свидетельство принято в работу"
      : "Свидетельство не подтверждено";
  if (e.action === "resubmit")
    return "Заявка дополнена · Нужно уточнить → На проверке";
  if (e.action === "status") {
    const [transition, ...why] = e.body.split(" · ");
    return [
      transition
        .split(">")
        .map((k) => status[codes.indexOf(k)] || k)
        .join(" → "),
      ...why,
    ].join(" · ");
  }
  return e.action === "edit"
    ? "Анкета обновлена"
    : e.action === "poster"
      ? "Текст макета сохранён"
      : "Добавлена внутренняя заметка";
}
export function view(c: Case, entries: Entry[]) {
  const d = c.details || {},
    related = entries.filter((e) => e.case_id === c.id);
  const logs = related.map((e) => ({
    at: when(e.created_at),
    by:
      e.action === "resubmit"
        ? "Заявитель"
        : "Координатор · " + e.actor.slice(0, 8),
    what: label(e),
    stamp: e.created_at,
  }));
  logs.push({
    at: when(c.created_at),
    by: "Заявитель",
    what:
      d.kind === "sighting"
        ? "Получено свидетельство"
        : "Заявка зарегистрирована",
    stamp: c.created_at || "",
  });
  const notes = related
    .filter((e) => e.action === "note")
    .map((e) => ({
      text: e.body,
      by: e.actor.slice(0, 8),
      at: when(e.created_at),
    }));
  const photos = [c.photo, d.full, d.extra].filter((x) =>
    x?.startsWith("data:image/"),
  );
  return {
    raw: c,
    id: c.id,
    short: c.id.slice(0, 8),
    kind: d.kind || "full",
    name: c.name,
    age: c.age || "",
    district: c.district || "",
    date: c.date || "",
    time: d.time || "",
    place: c.place || "",
    height: d.height || "",
    desc: c.description || "",
    s: codes.indexOf(c.status),
    text: c.poster_text ?? undefined,
    cover: 0,
    photos,
    logs,
    notes,
  };
}
export async function manage(
  row: Case,
  action: string,
  payload: Record<string, string>,
  correction?: Partial<Case>,
) {
  const rev = row.revision || 0;
  if (db) {
    const { error } =
      action === "review"
        ? await db.rpc("polaris_review_sighting", {
            p_id: row.id,
            p_revision: rev,
            p_result: payload.result,
          })
        : action === "status" && payload.status === "active"
          ? await db.rpc("polaris_publish_demo", {
              p_id: row.id,
              p_revision: rev,
              p_poster: payload.poster,
              p_confirm: payload.checked === "true",
            })
          : await db.rpc("polaris_manage", {
              p_id: row.id,
              p_revision: rev,
              p_action: action,
              p_data: payload,
            });
    if (error) throw error;
    return;
  }
  const rows = JSON.parse(localStorage.getItem("polaris1") || "[]") as Case[];
  const c = rows.find((x) => x.id === row.id);
  if (!c || (c.revision || 0) !== rev)
    throw Error("Обновите список и откройте заявку заново.");
  let body = payload.body || "";
  if (action === "review") {
    if (c.status !== "new" || c.details?.kind !== "sighting")
      throw Error("Проверка недоступна");
    c.status = "closed";
    c.details = { ...c.details, review: payload.result };
    body = payload.result;
  } else if (action === "resubmit") {
    if (!correction || c.status !== "clarify" || c.owner !== row.owner)
      throw Error("Уточнение недоступно");
    Object.assign(c, correction, {
      status: "new",
      feedback: null,
      poster_text: null,
    });
  } else if (action === "status") {
    c.feedback = body;
    body = c.status + ">" + payload.status + (body ? " · " + body : "");
    c.status = payload.status;
    if (c.status === "active") c.poster_text = payload.poster;
  } else if (action === "poster") c.poster_text = body;
  else if (action === "edit") {
    const { time, height, full, extra, ...fields } = payload;
    Object.assign(c, fields);
    c.details = { ...c.details, time, height, full, extra };
    c.poster_text = null;
    if (c.status === "approved") c.status = "new";
  }
  c.revision = rev + 1;
  const log = JSON.parse(localStorage.getItem(localKey) || "[]");
  log.unshift({
    action,
    body,
    case_id: c.id,
    actor: "Демо",
    created_at: new Date().toISOString(),
  });
  const prev = localStorage.getItem("polaris1")!;
  localStorage.setItem("polaris1", JSON.stringify(rows));
  try {
    localStorage.setItem(localKey, JSON.stringify(log));
  } catch (e) {
    localStorage.setItem("polaris1", prev);
    throw e;
  }
}

export async function resubmit(original: Case, data: Case) {
  const revision = original.revision ?? 0;
  const {
    name,
    age,
    date,
    district,
    place,
    description,
    photo,
    contact,
    details,
  } = data;
  const fields = {
    name,
    age,
    date,
    district,
    place,
    description,
    photo,
    contact,
    details,
  };
  if (db) {
    const { error } = await db.rpc("polaris_resubmit", {
      p_id: original.id,
      p_revision: revision,
      p_data: fields,
    });
    if (error) throw error;
  } else {
    await manage(original, "resubmit", {}, fields);
  }
  return {
    ...original,
    ...fields,
    revision: revision + 1,
    status: "new",
    feedback: null,
    poster_text: null,
  };
}
