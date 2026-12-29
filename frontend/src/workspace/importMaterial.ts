/// <reference types="vite/client" />
import type { Worker } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export async function readMaterial(
  file: File,
  status: (s: string) => void,
  signal: AbortSignal,
) {
  if (!file.size || file.size > 20 * 1024 * 1024)
    throw Error("Choose a nonempty file up to 20 MB.");
  let worker: Worker | undefined;
  let scanned = false;
  async function recognize(input: HTMLCanvasElement | File) {
    scanned = true;
    if (!worker) {
      status("Preparing English text recognition…");
      const { createWorker, OEM } = await import("tesseract.js");
      worker = await createWorker("eng", OEM.LSTM_ONLY, {
        langPath: new URL(import.meta.env.BASE_URL + "ocr", location.href).href,
        workerPath: new URL(workerPath, location.href).href,
        corePath: new URL(corePath, location.href).href,
        cacheMethod: "none",
        workerBlobURL: false,
      });
    }
    signal.throwIfAborted();
    status("Reading the image. Check the extracted words before saving.");
    return (await worker.recognize(input)).data.text.trim();
  }
  let text = "",
    truncated = false;
  try {
    if (/\.pdf$/i.test(file.name)) {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = pdfWorker;
      const job = pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
        maxImageSize: 16000000,
      });
      try {
        const doc = await job.promise;
        if (doc.numPages > 30) truncated = true;
        for (let i = 1; i <= Math.min(30, doc.numPages); i++) {
          signal.throwIfAborted();
          status("Reading page " + i + " of " + doc.numPages);
          const page = await doc.getPage(i);
          const items = (await page.getTextContent()).items;
          let content = items
            .map((t) => ("str" in t ? t.str : ""))
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();
          if (!content) {
            const canvas = document.createElement("canvas");
            const view = page.getViewport({ scale: 1 });
            const viewport = page.getViewport({
              scale: Math.min(2, 1800 / Math.max(view.width, view.height)),
            });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvas, viewport }).promise;
            content = await recognize(canvas);
          }
          if (content) text += "[Page " + i + "]\n" + content + "\n";
          page.cleanup();
          if (text.length > 50000) break;
        }
      } finally {
        await job.destroy();
      }
    } else if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
      text = await recognize(file);
    } else if (/\.(txt|md)$/i.test(file.name)) {
      text = await file.text();
    } else throw Error("Choose a PDF, plain text, Markdown or an image.");
    text = text.replaceAll("\u0000", "").trim();
    if (!text)
      throw Error(
        "No readable text found. Use a clearer photo or paste your notes.",
      );
    return {
      text: text.slice(0, 50000),
      scanned,
      truncated: truncated || text.length > 50000,
    };
  } finally {
    if (worker) await (worker as Worker).terminate();
  }
}
