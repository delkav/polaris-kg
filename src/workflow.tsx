import { useState, useEffect } from "react";
import { db, blank, type Case } from "./data";

export async function catalog(): Promise<Case[]> {
  if (!db) return [];
  const { data, error } = await db
    .from("polaris_public")
    .select("*")
    .order("published_at", { ascending: false });
  if (error) throw error;
  return data.map((r) => ({
    ...blank,
    ...r,
    photo: r.photo ?? "",
    status: "published",
  }));
}

type Props = {
  item: Case;
  staff: boolean;
  uid: string;
  ky: boolean;
  labels: Record<string, string>;
};
export function Activity({ item, staff, uid, ky, labels }: Props) {
  const t = (ru: string, k: string) => (ky ? k : ru);
  const [events, setEvents] = useState<
    { status: string; created_at: string }[]
  >([]);
  const [notes, setNotes] = useState<{ note: string; contact: string }[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    const client = db;
    if (!client || !uid) return;
    async function read() {
      if (staff || uid === item.owner) {
        const { data, error } = await client!
          .from("polaris_events")
          .select("status,created_at")
          .eq("case_id", item.id)
          .order("id");
        if (error) throw error;
        if (live) setEvents(data);
      }
      if (staff) {
        const { data, error } = await client!
          .from("polaris_sightings")
          .select("note,contact")
          .eq("case_id", item.id)
          .order("id", { ascending: false });
        if (error) throw error;
        if (live) setNotes(data);
      }
    }
    read().catch((e) => {
      if (live) setMessage(e.message);
    });
    return () => {
      live = false;
    };
  }, [item.id, item.owner, item.status, staff, uid, revision]);
  if (!db) return null;
  return (
    <>
      {events.length > 0 && (
        <section>
          <h3>{t("История статусов", "Статустар тарыхы")}</h3>
          {events.map((e, i) => (
            <p key={i}>
              {labels[e.status]} · {new Date(e.created_at).toLocaleString()}
            </p>
          ))}
        </section>
      )}
      {staff ? (
        <section>
          <h3>
            {t("Сообщения очевидцев", "Күбөлөрдүн билдирүүлөрү")} ·{" "}
            {notes.length}
          </h3>
          <button className="link" onClick={() => refresh((v) => v + 1)}>
            {t("Обновить", "Жаңылоо")}
          </button>
          {notes.map((n, i) => (
            <p key={i}>
              {n.note} · {n.contact}
            </p>
          ))}
        </section>
      ) : (
        item.status === "published" &&
        (uid ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                fields = new FormData(form);
              setSending(true);
              try {
                const { error } = await db!
                  .from("polaris_sightings")
                  .insert({
                    case_id: item.id,
                    note: String(fields.get("note")).trim(),
                    contact: String(fields.get("contact")).trim(),
                  });
                if (error) throw error;
                form.reset();
                setMessage(
                  t(
                    "Сообщение отправлено координатору",
                    "Билдирүү координаторго жөнөтүлдү",
                  ),
                );
              } catch (e) {
                setMessage((e as Error).message);
              } finally {
                setSending(false);
              }
            }}
          >
            <h3>{t("Я видел(а) этого человека", "Мен бул адамды көрдүм")}</h3>
            <label>
              {t("Где и когда?", "Кайда жана качан?")}
              <textarea name="note" required maxLength={500} />
            </label>
            <label>
              {t(
                "Тестовый контакт для координатора",
                "Координатор үчүн байланыш",
              )}
              <input name="contact" required maxLength={80} />
            </label>
            <button className="cta" disabled={sending}>
              {t("Сообщить", "Жөнөтүү")}
            </button>
          </form>
        ) : (
          <p>
            {t(
              "Чтобы сообщить информацию, войдите через профиль.",
              "Маалымат берүү үчүн профилге кириңиз.",
            )}
          </p>
        ))
      )}
      <p role="status">{message}</p>
    </>
  );
}

export function Correction({
  value,
  apply,
  ky,
}: {
  value: string;
  apply: (s: string) => void;
  ky: boolean;
}) {
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!db || import.meta.env.VITE_POLARIS_AI !== "true") return null;
  const nums: string[] = [];
  const text = value.replace(/\p{N}+/gu, (n) => {
    nums.push(n);
    return "⟦IZDE_" + String.fromCharCode(64 + nums.length) + "⟧";
  });
  return (
    <details>
      <summary>
        {ky ? "Текстти ЖИ менен оңдоо" : "Проверить текст с ИИ"}
      </summary>
      <p>
        {ky
          ? "Groq кызматына жеке маалыматтарды жөнөтпөңүз."
          : "Проверьте фрагмент перед отправкой в Groq. Уберите имена, адреса и контакты."}
      </p>
      <blockquote>{text}</blockquote>
      <button
        className="link"
        disabled={
          busy ||
          !text.trim() ||
          nums.length > 26 ||
          /(?:\d[ .()-]*){7,}/.test(value)
        }
        onClick={async () => {
          setBusy(true);
          setError("");
          setResult("");
          try {
            const { data, error } = await db!.functions.invoke(
              "hyper-processor",
              { body: { field: "marks", text } },
            );
            if (error) throw error;
            const fixed = String(data.corrected_text).replace(
              /⟦IZDE_([A-Z])⟧/g,
              (_, x) => nums[x.charCodeAt(0) - 65],
            );
            if (fixed.length > 140) throw Error();
            setResult(fixed);
          } catch {
            setError(
              ky
                ? "Текст оңдолгон жок"
                : "Исправление недоступно. Проверьте текст и настройки ИИ.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {ky ? "Жөнөтүү" : "Отправить на проверку"}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p>{result}</p>
          <button
            className="link"
            onClick={() => {
              apply(result);
              setResult("");
            }}
          >
            {ky ? "Колдонуу" : "Применить"}
          </button>
        </>
      )}
    </details>
  );
}
