import { build } from "esbuild";
import fs from "node:fs";
const result = await build({
  stdin: {
    contents:
      "import {createRoot} from 'react-dom/client';import Studio from './app/studio';createRoot(document.querySelector('#app')).render(<Studio ai={false}/>)",
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  jsx: "automatic",
  bundle: true,
  minify: true,
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
});
const css = fs
  .readdirSync(".next/static/css")
  .map((f) => fs.readFileSync(".next/static/css/" + f, "utf8"))
  .join("")
  .replace(/@font-face\{[^}]+\}/g, (s) =>
    s.includes("-latin-wght-")
      ? s.replace(
          /url\(\/_next\/([^)]*)\)/g,
          (_, f) =>
            "url(data:font/woff2;base64," +
            fs.readFileSync(".next/" + f).toString("base64") +
            ")",
        )
      : "",
  );
const licenses = [
  "@fontsource-variable/inter",
  "@fontsource-variable/manrope",
  "lucide-react",
  "react",
  "react-dom",
]
  .map((n) => fs.readFileSync("node_modules/" + n + "/LICENSE", "utf8"))
  .join("\n");
fs.writeFileSync(
  process.argv[2] || "BriefReady.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BriefReady · Local</title><style>' +
    css +
    '</style><body><div id="app"></div><script>' +
    result.outputFiles[0].text.replaceAll("</script", "<\\/script") +
    "</script><!--" +
    licenses.replaceAll("--", "—") +
    "--></body></html>",
);
