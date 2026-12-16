import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
// Capture the return before the auth client consumes the fragment.
// Never use a previously signed-in account as proof that this link worked.
const incoming = (() => {
  const hash = new URLSearchParams(location.hash.slice(1)),
    query = new URLSearchParams(location.search);
  const error =
    hash.has("error") ||
    hash.has("error_code") ||
    query.has("error") ||
    query.has("error_code");
  const signup = hash.get("type") === "signup";
  if (!error && !signup) return null;
  return { error, token: signup ? hash.get("access_token") : null };
})();
export const db = url && key ? createClient(url, key) : null;
export type LinkResult = "confirmed" | "failed";
async function resolveLink(): Promise<LinkResult> {
  const token = incoming?.token;
  if (incoming) incoming.token = null;
  try {
    if (!db || !incoming) return "failed";
    const { error } = await db.auth.initialize();
    if (error || incoming.error || !token) return "failed";
    const {
      data: { session },
    } = await db.auth.getSession();
    return session?.access_token === token && session.user.email_confirmed_at
      ? "confirmed"
      : "failed";
  } catch {
    return "failed";
  } finally {
    const clean = new URL(location.href);
    for (const key of ["error", "error_description", "error_code", "error_uri"])
      clean.searchParams.delete(key);
    history.replaceState(history.state, "", clean.pathname + clean.search);
  }
}
export const emailReturn = db && incoming ? resolveLink() : null;
export const districts = [
  "Октябрьский",
  "Ленинский",
  "Свердловский",
  "Первомайский",
];
export const blank = {
  name: "",
  age: "",
  district: districts[0],
  date: "",
  place: "",
  description: "",
  photo: "",
  contact: "",
  status: "new",
  id: "",
  owner: "",
};
export type Case = typeof blank & {
  revision?: number;
  created_at?: string;
  feedback?: string | null;
  poster_text?: string | null;
  details?: Record<string, string> | null;
};
export const samples = ["Айдана", "Бакыт"].map((name, i) => ({
  ...blank,
  id: "demo" + i,
  name,
  age: i ? "64" : "29",
  district: districts[i],
  status: "approved",
  description: i ? "Тёмная куртка" : "Серая куртка",
}));
export async function getCases() {
  if (!db)
    return JSON.parse(localStorage.getItem("polaris1") || "[]") as Case[];
  const { data, error } = await db
    .from("polaris_cases")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Case[];
}
export async function save(c: Case, update = false) {
  if (db) {
    const { error } = await (update
      ? db
          .from("polaris_cases")
          .update({ status: c.status, description: c.description })
          .eq("id", c.id)
          .select("id")
          .single()
      : db.from("polaris_cases").insert(c));
    if (error) throw error;
  } else {
    const rows = await getCases();
    localStorage.setItem(
      "polaris1",
      JSON.stringify(
        update
          ? rows.map((r) => (r.id === c.id ? c : r))
          : [{ ...c, created_at: new Date().toISOString() }, ...rows],
      ),
    );
  }
}
export async function resize(file: File) {
  if (
    file.size > 10000000 ||
    !["image/jpeg", "image/webp", "image/png"].includes(file.type)
  )
    throw Error("JPG, PNG, WebP · до 10 МБ");
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 720 / Math.max(img.width, img.height));
  canvas.width = img.width * ratio;
  canvas.height = img.height * ratio;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}
