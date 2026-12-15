import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { Case } from "./data";
export async function poster(c: Case) {
  const el = document.createElement("canvas");
  el.width = 900;
  el.height = 1200;
  const g = el.getContext("2d")!;
  g.fillStyle = "white";
  g.fillRect(0, 0, 900, 1200);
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
  if (c.photo.startsWith("data:image/")) {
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
  line(c.name + (c.age ? " • " + c.age : ""), 775, 58);
  line(c.district + " район   " + c.date, 847, 38);
  line(c.place, 902, 32);
  const rows = c.description.match(/.{1,40}(?:\s|$)|.{1,40}/gu) || [];
  if (rows.length > 4) throw Error("Сократите описание для макета");
  rows.forEach((s, i) => line(s, 955 + 43 * i, 33));
  g.save();
  g.translate(450, 510);
  g.rotate(-0.36);
  g.translate(-450, -510);
  line("ДЕМО • POLARIS KG", 550, 75, "rgba(185,55,36,.64)");
  g.restore();
  line("ТЕСТОВЫЕ ДАННЫЕ • НЕ РАСПРОСТРАНЯТЬ", 1170, 34, "#a13f32");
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
