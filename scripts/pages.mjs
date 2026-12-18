import { build } from "vite";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

// Keep Pages isolated from local Supabase configuration and native builds.
await build({
  base: "/polaris-kg/",
  envDir: false,
  define: {
    "import.meta.env.VITE_SUPABASE_URL": '""',
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": '""',
    "import.meta.env.VITE_POLARIS_AI": '"false"',
  },
});
const html = readFileSync("dist/index.html", "utf8");
writeFileSync(
  "dist/index.html",
  html.replace(
    "</body>",
    `<script>
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(console.error);
}
</script></body>`,
  ),
);
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map(
    (entry) =>
      entry.parentPath.replaceAll("\\", "/").replace(/^dist\/?/, "") +
      "/" +
      entry.name,
  )
  .map((path) => path.replace(/^\//, ""))
  .sort();
const worker = readFileSync("scripts/worker.js", "utf8");
const hash = createHash("sha256").update(worker);
for (const path of files)
  hash.update(path).update(readFileSync("dist/" + path));
writeFileSync(
  "dist/sw.js",
  "const version = " +
    JSON.stringify(hash.digest("hex").slice(0, 16)) +
    ";\nconst files = " +
    JSON.stringify(files) +
    ";\n" +
    worker,
);
writeFileSync("dist/.nojekyll", "\n");
