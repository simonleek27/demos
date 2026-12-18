const fs = require("fs");
let s = fs.readFileSync("dist/index.html", "utf8");
s = s
  .replace(
    /<script[^>]*src="\/([^"]+)"[^>]*><\/script>/,
    (_, path) =>
      '<script type="module">' +
      fs
        .readFileSync("dist/" + path, "utf8")
        .replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link[^>]*href="\/([^"]+\.css)"[^>]*>/,
    (_, path) =>
      "<style>" + fs.readFileSync("dist/" + path, "utf8") + "</style>",
  );
fs.writeFileSync("Overtone.html", s);
fs.appendFileSync(
  "Overtone.html",
  "\n<!--\n" +
    [
      "@fontsource-variable/dm-sans/LICENSE",
      "react/LICENSE",
      "react-dom/LICENSE",
      "lucide-react/LICENSE",
    ]
      .map((p) =>
        fs.readFileSync("node_modules/" + p, "utf8").replace(/-->/g, "-- >"),
      )
      .join("\n") +
    "\n-->",
);
