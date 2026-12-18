import { readFileSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(f, "utf8");
const template = read("dist/index.html");
const asset = (path) => {
  if (!path.startsWith("/assets/")) throw Error("Unexpected asset");
  return read("dist" + path);
};
const html = template
  .replace(
    /<script[^>]+src="([^"]+)"[^>]*><\/script>/,
    (_, file) =>
      '<script type="module">' +
      asset(file).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/,
    (_, file) => "<style>" + asset(file) + "</style>",
  )
  .replace(
    "/circuit.svg",
    "data:image/svg+xml;base64," +
      Buffer.from(read("public/circuit.svg")).toString("base64"),
  );
if (html.includes('"/assets/') || html.includes("url(/assets/"))
  throw Error("External references found");
writeFileSync("Circuit Studio.html", html);
