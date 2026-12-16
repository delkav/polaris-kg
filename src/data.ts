import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const db = url && key ? createClient(url, key) : null;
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
