import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const base = process.env.GITHUB_PAGES === "true" ? "/rust-events-tracing/" : "/";

export default defineConfig({
  base,
  plugins: [preact()],
  server: {
    port: 5174,
  },
  worker: {
    format: "es",
  },
});
