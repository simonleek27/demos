const fs = require("fs");
fs.writeFileSync(
  "src/inline.js",
  "export const processor=" +
    JSON.stringify(fs.readFileSync("src/processor.js", "utf8")) +
    ';\nexport const font="data:font/woff2;base64,' +
    fs.readFileSync(
      "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
      "base64",
    ) +
    '"',
);
