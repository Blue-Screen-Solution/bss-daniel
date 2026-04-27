import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

/** Vite build config: `/daniel-form/` base path, Tailwind, React Router plugin, and TS path aliases. */
export default defineConfig({
  base: "/daniel-form/",
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
});
