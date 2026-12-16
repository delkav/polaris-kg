import QR from "qrcode-generator";
import { formatChoices } from "./choices";
import { summary, type Answers } from "./questions";
import type { Case } from "./data";

const clean = (value?: string) => (value || "").replace(/\s+/g, " ").trim();
const join = (...xs: (string | undefined)[]) =>
  xs.map(clean).filter(Boolean).join(", ");
const ru = (v: string) => v;
const ky = (_: string, v: string) => v;
const child = "ПРОПАЛ РЕБЁНОК!",
  adult = "ПРОПАЛ ЧЕЛОВЕК!";
const titles = [child, adult, "ПРОПАЛА ЖЕНЩИНА!", "ПРОПАЛ МУЖЧИНА!"];
// Only the deployment owner can configure public organization details.
const hotline = String(import.meta.env.VITE_NOTICE_HOTLINES || "").trim();
const channel = String(import.meta.env.VITE_NOTICE_QR_URL || "").trim();
export const officialContacts =
  /^\+996(?: ?\d){9}(?:, ?\+996(?: ?\d){9})?$/.test(hotline) &&
  /^https:\/\/[a-z0-9.-]+\/[a-z0-9_./-]{1,80}$/i.test(channel);
const phone = /@|[+]?([0-9][ ()-]*){9,}/;
export function noticeError(text: string) {
  if (!text.trim() || text.length > 2400)
    return "Проверьте длину текста (до 2400 знаков).";
  if (phone.test(text)) return "Уберите личные контакты из текста.";
  if (/(?:^|[\s,])(?:дом|квартира|д\.|кв\.|подъезд)\s*№?\s*\d/iu.test(text))
    return "Уберите номер дома или квартиры.";
  return "";
}
// Only explicitly selected fields can enter the editable public draft.
export function makeNotice(
  r: {
    raw: Case;
    name: string;
    age: string | number;
    district: string;
    date: string;
    time: string;
    height: string;
    desc: string;
  },
  years: string,
) {
  const d: Answers = r.raw.details || {},
    a = formatChoices(d, ru, true);
  const name = clean(r.name),
    age = String(r.age);
  const year =
    /^\d{4}$/.test(a.year) &&
    Number(r.date.slice(0, 4)) - Number(a.year) === Number(age)
      ? a.year + " г.р."
      : "";
  const when = [r.date.split("-").reverse().join("."), r.time]
    .filter(Boolean)
    .join(" в ");
  const loc = clean(a.city).replace(/[,;].*$/, "");
  const city = loc && !/\d|@|https?:/i.test(loc) ? loc : "";
  const place = [clean(r.district), city].filter(Boolean).join(" · ");
  const edited =
    r.desc !== summary(a, ru) &&
    r.desc !== summary(formatChoices(d, ky, true), ky);
  const clothes = join(a.top, a.bottom, a.shoes, a.accessories);
  const looks = join(
    r.height && "рост " + r.height + " см",
    a.weight && "вес " + a.weight + " кг",
    a.build && "телосложение — " + a.build,
    (a.hair || a.length) &&
      "волосы — " + [a.hair, a.length].filter(Boolean).join(", "),
    a.eyes && "глаза — " + a.eyes,
  );
  const marks = join(a.marks, a.scars, a.tattoos, a.spots, a.other);
  const body =
    edited && r.desc
      ? [r.height && "Рост: " + r.height + " см", "Описание: " + r.desc]
      : [
          clothes && "Одежда и обувь: " + clothes,
          looks && "Приметы: " + looks,
          marks && "Особые приметы: " + marks,
        ];
  return [
    join(name, age && age + " " + years, year),
    place || "Кыргызстан",
    age && +age < 18 ? child : adult,
    when && "Последний раз видели: " + when,
    a.landmark && "Ориентир: " + a.landmark,
    ...body,
    a.belongings && "При себе: " + a.belongings,
  ]
    .map(clean)
    .filter(Boolean)
    .join("\n");
}

export function layoutNotice(c: Case) {
  const lines = (
    c.poster_text?.trim() ||
    [c.name, c.place, c.date, c.description].filter(Boolean).join("\n")
  )
    .split(/\r?\n/)
    .map(clean);
  const name = lines.shift() || "Имя не указано",
    place = lines.shift() || "";
  const age = name.match(/, (\d{1,3}) (?:год|года|лет)(?:,|$)/u)?.[1] || c.age;
  const title = titles.includes(lines[0])
    ? lines.shift()!
    : age && +age < 18
      ? child
      : adult;
  return { name, place, title, body: lines.filter(Boolean) };
}

export async function drawNotice(c: Case) {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d")!;
  const { name, place, title, body } = layoutNotice(c);
  if ((c.poster_text?.length || 0) > 2400)
    throw new Error("Сократите текст до 2400 знаков.");
  const font = (size: number, bold = false) => {
    g.font = (bold ? "bold " : "") + size + "px Arial, sans-serif";
  };
  const red = "#c51f1c",
    ink = "#211f22";
  const blocks: {
    text: string;
    x: number;
    y: number;
    size: number;
    bold: boolean;
    color: string;
  }[] = [];
  let y = 224;
  function paragraph(value: string, size: number, bold = false, color = ink) {
    font(size, bold);
    let row = "";
    const flush = () => {
      blocks.push({ text: row, x: 710, y, size, bold, color });
      row = "";
      y += Math.ceil(size * 1.17);
    };
    for (const word of value.split(/\s+/)) {
      if (row && g.measureText(row + " " + word).width > 876) flush();
      if (row) row += " ";
      for (const ch of word) {
        if (g.measureText(row + ch).width > 876) flush();
        row += ch;
      }
    }
    if (row) flush();
    y += 13;
  }
  paragraph(
    "КЫРГЫЗСТАН" + (place && place !== "Кыргызстан" ? " · " + place : ""),
    38,
    true,
  );
  paragraph(name, 55, true);
  y += 10;
  if (body.length > 32)
    body.splice(30, body.length - 30, body.slice(30).join(" "));
  body.forEach((line, i) => paragraph(line, 32, i === 0, i === 0 ? red : ink));
  canvas.width = 1660;
  canvas.height = Math.max(1262, y + 210);
  const H = canvas.height;
  const gradient = g.createLinearGradient(0, 0, 1660, 300);
  ["#851604", "#eb1823", "#9e180e", "#ef1723", "#761304"].forEach((v, i) =>
    gradient.addColorStop(i / 4, v),
  );
  g.fillStyle = gradient;
  g.fillRect(0, 0, 1660, H);
  g.fillStyle = "white";
  g.fillRect(42, 42, 1576, H - 84);
  g.textBaseline = "top";
  function center(
    text: string,
    x: number,
    top: number,
    size: number,
    maxWidth: number,
    color: string | CanvasGradient,
  ) {
    g.textAlign = "center";
    font(size, true);
    g.fillStyle = color;
    g.fillText(text, x, top, maxWidth);
    g.textAlign = "left";
  }
  center(title, 830, 55, 148, 1510, gradient);
  const x = 82,
    top = 228,
    w = 580,
    h = 762;
  g.save();
  g.shadowBlur = 22;
  g.shadowColor = "#0005";
  g.shadowOffsetY = 6;
  g.fillStyle = "#f1f3f5";
  g.fillRect(x, top, w, h);
  g.restore();
  if (c.photo?.startsWith("data:image/")) {
    const img = new Image();
    img.src = c.photo;
    await img.decode();
    const k = Math.min(w / img.width, h / img.height);
    g.drawImage(
      img,
      x + (w - img.width * k) / 2,
      top + (h - img.height * k) / 2,
      img.width * k,
      img.height * k,
    );
  } else center("Нет фотографии", 372, 574, 40, 510, "#576575");
  for (const b of blocks) {
    font(b.size, b.bold);
    g.fillStyle = b.color;
    g.fillText(b.text, b.x, b.y);
  }
  const ref = c.id.slice(0, 8).toUpperCase();
  const qr = QR(0, "M");
  qr.addData(officialContacts ? channel : "POLARIS KG DEMO / " + ref);
  qr.make();
  const n = qr.getModuleCount(),
    unit = Math.floor(145 / n);
  g.fillStyle = ink;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (qr.isDark(i, j))
        g.fillRect(75 + j * unit, H - 202 + i * unit, unit, unit);
  center("POLARIS KG   /   ДЕМО   •   №" + ref, 372, 1002, 30, 576, red);
  center(
    officialContacts
      ? "Если вы видели этого человека, сообщите по телефонам"
      : "Есть сведения? Откройте поиск №" + ref + " в POLARIS KG",
    916,
    H - 169,
    36,
    1284,
    ink,
  );
  center(
    officialContacts ? hotline : "Я ВИДЕЛ(А) ЭТОГО ЧЕЛОВЕКА",
    916,
    H - 116,
    54,
    1260,
    red,
  );
  center("УЧЕБНЫЙ МАКЕТ  •  НЕ РАСПРОСТРАНЯТЬ", 830, H - 31, 23, 1470, "white");
  return canvas.toDataURL();
}
