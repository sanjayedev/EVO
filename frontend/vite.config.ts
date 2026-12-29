import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";

// Tesseract loads trained data by language code. Serve it with a stable
// file name, from EVO's own origin, including on Android and Pages.
function englishOcr(): Plugin {
  const data = () =>
    readFileSync(
      new URL(
        "./node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
        import.meta.url,
      ),
    );
  const fileName = "ocr/eng.traineddata.gz";
  return {
    name: "english-ocr",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.endsWith("/" + fileName)) return next();
        res.setHeader("Content-Type", "application/gzip");
        res.end(data());
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName, source: data() });
    },
  };
}
export default defineConfig({ plugins: [tailwindcss(), englishOcr()] });
