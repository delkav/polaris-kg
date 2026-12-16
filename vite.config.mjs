import { defineConfig } from "vite";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const version = Date.now();
export default defineConfig({
  define: { __DEMO_BUILD__: JSON.stringify(version) },
  plugins: [
    {
      name: "polaris-shell",
      apply: "build",
      writeBundle({ dir }, bundle) {
        const paths = Object.keys(bundle)
          .filter(
            (k) =>
              k === "index.html" ||
              (k.startsWith("assets/") && !k.endsWith(".map")),
          )
          .map((k) => "/" + k);
        if (!paths.includes("/index.html")) throw Error("Missing app shell");
        writeFileSync(
          join(dir, "sw.js"),
          `
const cacheName='polaris-shell-${version}',files=${JSON.stringify(paths)};
self.addEventListener('install',event=>event.waitUntil(
 caches.open(cacheName).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'}))))
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('polaris-shell-')&&name!==cacheName)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==location.origin||req.headers.has('authorization'))return;
 const path=req.mode==='navigate'&&url.pathname==='/'?'/index.html':url.pathname;
 if(!files.includes(path))return;
 event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(path))||fetch(req)));
});`,
        );
      },
    },
  ],
});
