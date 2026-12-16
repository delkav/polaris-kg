import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
export { drawNotice as poster } from "./notice";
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
