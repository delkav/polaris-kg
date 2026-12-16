import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { Case } from "./data";
export async function poster(c: Case) {
  const el = document.createElement("canvas");
  el.width = 900;
  const wrap = (text: string, width: number) => {
    const result: string[] = [];
    for (const paragraph of text.split(/\n/)) {
      let row = "";
      for (const word of paragraph.split(/\s+/)) {
        if (!word) continue;
        if (row && row.length + word.length + 1 > width) {
          result.push(row);
          row = "";
        }
        const pieces = word.match(new RegExp(".{1," + width + "}", "gu")) || [];
        for (const piece of pieces) {
          if (row && row.length + piece.length + 1 > width) {
            result.push(row);
            row = "";
          }
          row += (row ? " " : "") + piece;
        }
      }
      if (row) result.push(row);
    }
    return result;
  };
  const names = c.poster_text
    ? []
    : wrap(c.name + (c.age ? " • " + (c.details ? "≈ " : "") + c.age : ""), 28);
  const rows = c.poster_text
    ? wrap(c.poster_text, 40)
    : [...wrap(c.place || "", 40), ...wrap(c.description || "", 40)];
  el.height = Math.max(1200, 900 + names.length * 60 + rows.length * 44 + 100);
  const g = el.getContext("2d")!;
  g.fillStyle = "white";
  g.fillRect(0, 0, 900, el.height);
  g.fillStyle = "#142337";
  g.fillRect(0, 0, 900, 135);
  g.textAlign = "center";
  function line(t: string, y: number, size: number, color = "#142337") {
    g.font = "bold " + size + "px Arial";
    g.fillStyle = color;
    g.fillText(t, 450, y, 818);
  }
  line("POLARIS KG    /    ДЕМО", 84, 54, "white");
  line("УЧЕБНАЯ ОРИЕНТИРОВКА", 210, 48);
  if (c.photo?.startsWith("data:image/")) {
    const img = new Image();
    img.src = c.photo;
    await img.decode();
    const scale = Math.min(800 / img.width, 450 / img.height);
    const w = scale * img.width,
      h = scale * img.height;
    g.drawImage(img, 450 - w / 2, 470 - h / 2, w, h);
  } else {
    line(c.name.slice(0, 1).toUpperCase(), 540, 185, "#526173");
  }
  let y = 775;
  for (const name of names) {
    line(name, y, 48);
    y += 60;
  }
  if (!c.poster_text)
    line(
      [c.district, c.date, c.details?.time].filter(Boolean).join(" · "),
      y,
      37,
    );
  for (const row of rows) {
    y += 44;
    line(row, y, 32);
  }
  g.save();
  g.translate(450, 510);
  g.rotate(-0.36);
  g.translate(-450, -510);
  line("ДЕМО • POLARIS KG", 550, 75, "rgba(185,55,36,.64)");
  g.restore();
  line("ТЕСТОВЫЕ ДАННЫЕ • НЕ РАСПРОСТРАНЯТЬ", el.height - 30, 34, "#a13f32");
  return el.toDataURL();
}
export async function download(data: string) {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      directory: Directory.Cache,
      path: "polaris-demo.png",
      data: data.split(",")[1],
    });
    await Share.share({ files: [uri] });
  } else {
    const a = document.createElement("a");
    a.href = data;
    a.download = "polaris-demo.png";
    a.click();
  }
}
