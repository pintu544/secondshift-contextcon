import { fileURLToPath } from "node:url";

export default {
  output: "standalone",
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};
