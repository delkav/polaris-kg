import { Check } from "lucide-react";
import type { Answers, Translate } from "./questions";

function pairs(ru: string, ky: string) {
  const translations = ky.split("|");
  return ru.split("|").map((name, i) => [name, translations[i]] as const);
}
const lists: Record<string, ReturnType<typeof pairs>> = {
  sex: pairs("Мужской|Женский", "Эркек|Аял"),
  build: pairs(
    "Худощавое|Среднее|Плотное|Спортивное",
    "Арык|Орточо|Толук|Спорттук",
  ),
  hair: pairs(
    "Чёрные|Русые|Каштановые|Светлые|Рыжие|Седые",
    "Кара|Ачык күрөң|Күрөң|Сары|Кызгылт|Ак",
  ),
  length: pairs(
    "Короткие|Средние|Длинные|Нет волос",
    "Кыска|Орточо|Узун|Чачы жок",
  ),
  eyes: pairs("Карие|Голубые|Зелёные|Серые", "Күрөң|Көгүлтүр|Жашыл|Боз"),
  marks: pairs(
    "Шрамы|Татуировки|Родинки|Пирсинг",
    "Тырыктар|Татуировкалар|Калдар|Пирсинг",
  ),
  top: pairs(
    "Куртка|Футболка|Толстовка|Рубашка|Пальто|Платье",
    "Күрмө|Футболка|Жемпир|Көйнөк|Пальто|Узун көйнөк",
  ),
  bottom: pairs("Брюки|Джинсы|Юбка|Шорты", "Шым|Жынсы|Юбка|Шорты"),
  shoes: pairs(
    "Кроссовки|Туфли|Ботинки|Тапочки|Сапоги",
    "Кроссовка|Туфли|Ботинка|Тапочка|Өтүк",
  ),
  accessories: pairs(
    "Очки|Сумка|Рюкзак|Часы|Головной убор",
    "Көз айнек|Сумка|Рюкзак|Саат|Баш кийим",
  ),
};
const palette = pairs(
  "Чёрный|Белый|Серый|Синий|Голубой|Зелёный|Красный|Жёлтый|Розовый|Коричневый|Бежевый",
  "Кара|Ак|Боз|Көк|Көгүлтүр|Жашыл|Кызыл|Сары|Кызгылт|Күрөң|Ачык күрөң",
);
const paints = [
  "#21252b",
  "#fff",
  "#91979d",
  "#305ca3",
  "#86c6ec",
  "#448060",
  "#b73a37",
  "#edc752",
  "#eb93b1",
  "#775240",
  "#dbc4a0",
];
const many = ["marks", "top", "accessories"];
const clothes = ["top", "bottom", "shoes"];
const selected = (a: Answers, id: string) =>
  a["pick_" + id]?.split(",").filter(Boolean) || [];
export const hasChoices = (id: string) => Object.hasOwn(lists, id);
function labelFor(id: string, k: string, t: Translate) {
  if (k === "unknown") return t("Не знаю", "Билбейм");
  if (k === "other") return t("Другое", "Башка");
  if (k === "none") return t("Нет", "Жок");
  const item = lists[id][+k];
  return item ? t(...item) : "";
}
export function formatChoices(raw: Answers, t: Translate, poster = false) {
  const a = { ...raw };
  for (const id of Object.keys(lists)) {
    const keys = selected(a, id);
    if (!keys.length) continue;
    a[id] = keys
      .map((k) => {
        if (poster && (k === "unknown" || k === "none")) return "";
        const key = id + "_" + k;
        const text = k === "other" ? a["custom_" + id] : labelFor(id, k, t);
        const color = a["color_" + key];
        const shade =
          color === "other"
            ? a["shade_" + key]
            : color && palette[+color]
              ? t(...palette[+color])
              : "";
        const note = a["note_" + key];
        return [text, shade && "(" + shade + ")", note]
          .filter(Boolean)
          .join(" ");
      })
      .filter(Boolean)
      .join(", ");
  }
  return a;
}
export function Choices({
  id,
  label,
  a,
  t,
  set,
}: {
  id: string;
  label: string;
  a: Answers;
  t: Translate;
  set: (v: Answers) => void;
}) {
  const keys = selected(a, id);
  const options = lists[id].map((_, i) => String(i));
  if (!["sex", "length"].includes(id)) options.push("other");
  if (id === "marks" || id === "accessories") options.push("none");
  options.push("unknown");
  const multiple = many.includes(id);
  function toggle(k: string) {
    const next = { ...a };
    const exclusive = (v: string) => v === "unknown" || v === "none";
    const keep =
      multiple && !exclusive(k)
        ? keys.filter((x) => !exclusive(x) && x !== k)
        : [];
    if (!keys.includes(k)) keep.push(k);
    for (const old of keys.filter((x) => !keep.includes(x))) {
      for (const prefix of ["color_", "note_", "shade_"])
        delete next[prefix + id + "_" + old];
      if (old === "other") delete next["custom_" + id];
    }
    delete next[id];
    next["pick_" + id] = keep.join(",");
    if (id === "length" && keep.includes("3")) {
      delete next.hair;
      delete next.pick_hair;
      delete next.custom_hair;
    }
    set(next);
  }
  function input(key: string, title: string, required = true) {
    return (
      <label>
        {title}
        {required ? " *" : ""}
        <input
          name={key}
          type="text"
          maxLength={70}
          required={required}
          pattern=".*\S.*"
          value={a[key] || ""}
          onChange={(e) => set({ ...a, [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <fieldset className="pick" data-id={id}>
      <legend>{label}</legend>
      {multiple && (
        <small>
          {t("Можно выбрать несколько", "Бир нечесин тандасаңыз болот")}
        </small>
      )}
      <div className="chips">
        {options.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={keys.includes(k)}
            onClick={() => toggle(k)}
          >
            {keys.includes(k) && <Check size={14} />}
            {labelFor(id, k, t)}
          </button>
        ))}
      </div>
      {keys.includes("other") &&
        input("custom_" + id, t("Уточните", "Тактаңыз"))}
      {keys.map((k) => {
        if (["unknown", "none"].includes(k)) return null;
        const key = id + "_" + k,
          color = "color_" + key;
        const item =
          k === "other"
            ? a["custom_" + id] || labelFor(id, k, t)
            : labelFor(id, k, t);
        if (id === "marks")
          return (
            <div key={k}>
              {input(
                "note_" + key,
                item + t(" — где и как выглядит?", " — кайда жана кандай?"),
                false,
              )}
            </div>
          );
        if (!clothes.includes(id)) return null;
        function paint(v: string) {
          const next = { ...a, [color]: a[color] === v ? "" : v };
          if (next[color] !== "other") delete next["shade_" + key];
          set(next);
        }
        return (
          <div className="palette" key={k}>
            <strong>
              {item} · {t("цвет", "түсү")}
            </strong>
            <div className="chips">
              {palette.map((pair, i) => (
                <button
                  type="button"
                  key={i}
                  aria-pressed={a[color] === String(i)}
                  onClick={() => paint(String(i))}
                >
                  <i style={{ background: paints[i] }} />
                  {t(...pair)}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={a[color] === "other"}
                onClick={() => paint("other")}
              >
                {t("Другой", "Башка")}
              </button>
            </div>
            {a[color] === "other" &&
              input("shade_" + key, t("Укажите цвет", "Түсүн жазыңыз"))}
          </div>
        );
      })}
    </fieldset>
  );
}
