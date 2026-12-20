import { defineConfig } from "vite";
import path from "node:path";

export default defineConfig({
  base: "./",
  root: path.resolve(import.meta.dirname, "src/renderer"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/renderer"),
    emptyOutDir: true,
  },
});
