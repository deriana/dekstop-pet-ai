import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const EXTERNAL_MODELS_ROOT = "D:\\Live2d-model";

interface CatalogItem {
  id: string;
  category: string;
  name: string;
  relPath: string;
  url: string;
  absDir: string;
}

const MIME_TYPES: Record<string, string> = {
  ".json": "application/json; charset=utf-8",
  ".moc3": "application/octet-stream",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
};

function scanCubism3Models(rootDir: string): CatalogItem[] {
  const items: CatalogItem[] = [
    {
      id: "local-active",
      category: "★ Model Aktif Saat Ini",
      name: "Witch (魔女) — Installed",
      relPath: "apps/live2d-ai-companion/public/models/character/character.model3.json",
      url: "/models/character/character.model3.json",
      absDir: path.resolve(__dirname, "../live2d-ai-companion/public/models/character"),
    },
  ];

  if (!fs.existsSync(rootDir)) {
    return items;
  }

  const topCategories = fs
    .readdirSync(rootDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== ".git")
    .map((d) => d.name)
    .sort();

  const walk = (dir: string, category: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, category);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".model3.json")) {
        const relFromRoot = path.relative(rootDir, full).replace(/\\/g, "/");
        const relFromCat = path.relative(path.join(rootDir, category), full).replace(/\\/g, "/");
        const parts = relFromCat.split("/");
        let nameIdx = 0;
        while (
          nameIdx < parts.length - 1 &&
          /^(azue lane\(jp\)|live2dnew|live2d|assets|l2d|asneeded|model|models|char|characters|chara)$/i.test(
            parts[nameIdx],
          )
        ) {
          nameIdx++;
        }
        const displayName =
          parts.length > nameIdx + 1
            ? `${parts[nameIdx]} / ${parts[parts.length - 1].replace(/\.model3\.json$/i, "")}`
            : parts[nameIdx].replace(/\.model3\.json$/i, "");

        const encodedUrl =
          "/ext-models/" +
          relFromRoot
            .split("/")
            .map((seg) => encodeURIComponent(seg))
            .join("/");

        items.push({
          id: relFromRoot,
          category,
          name: displayName,
          relPath: relFromRoot,
          url: encodedUrl,
          absDir: path.dirname(full),
        });
      }
    }
  };

  for (const cat of topCategories) {
    walk(path.join(rootDir, cat), cat);
  }

  return items;
}

function live2dCatalogPlugin(): Plugin {
  let cachedCatalog: CatalogItem[] | null = null;

  return {
    name: "live2d-local-catalog",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || "/";
        const pathname = rawUrl.split("?")[0];

        if (pathname === "/api/catalog") {
          if (!cachedCatalog) {
            cachedCatalog = scanCubism3Models(EXTERNAL_MODELS_ROOT);
          }
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(
            JSON.stringify({
              rootDir: EXTERNAL_MODELS_ROOT,
              total: cachedCatalog.length,
              items: cachedCatalog,
            }),
          );
          return;
        }

        if (pathname.startsWith("/ext-models/")) {
          const encodedRel = pathname.slice("/ext-models/".length);
          let relDecoded: string;
          try {
            relDecoded = encodedRel
              .split("/")
              .map((seg) => decodeURIComponent(seg))
              .join(path.sep);
          } catch {
            res.statusCode = 400;
            res.end("Bad URL encoding");
            return;
          }

          const resolved = path.resolve(EXTERNAL_MODELS_ROOT, relDecoded);
          const rootResolved = path.resolve(EXTERNAL_MODELS_ROOT);
          if (!resolved.startsWith(rootResolved + path.sep)) {
            res.statusCode = 403;
            res.end("Forbidden");
            return;
          }

          if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
            res.statusCode = 404;
            res.end("Not Found");
            return;
          }

          const ext = path.extname(resolved).toLowerCase();
          res.statusCode = 200;
          res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
          fs.createReadStream(resolved).pipe(res);
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), live2dCatalogPlugin()],
  // Share public/ directory (official Cubism Core & active companion model)
  publicDir: path.resolve(__dirname, "../live2d-ai-companion/public"),
  server: {
    port: 5173,
    strictPort: true,
  },
});
