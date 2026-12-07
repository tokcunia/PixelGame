const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const webDirectory = path.join(projectRoot, "www");
const webFiles = [
  "style.css",
  "world.js",
  "player.js",
  "npc.js",
  "quests.js",
  "inventory.js",
  "dialogue.js",
  "navigation.js",
  "audio.js",
  "ui.js",
  "game.js"
];

fs.mkdirSync(webDirectory, { recursive: true });

for (const file of webFiles) {
  fs.copyFileSync(path.join(projectRoot, file), path.join(webDirectory, file));
}

const indexPath = path.join(projectRoot, "index.html");
const gameScriptTag = '  <script src="game.js?v=3"></script>';
const indexHtml = fs.readFileSync(indexPath, "utf8");
if (!indexHtml.includes(gameScriptTag)) {
  throw new Error("Unable to find the game script insertion point in index.html.");
}
fs.writeFileSync(
  path.join(webDirectory, "index.html"),
  indexHtml.replace(
    gameScriptTag,
    '  <script src="native-runtime.js"></script>\n' + gameScriptTag
  )
);

fs.cpSync(
  path.join(projectRoot, "assets"),
  path.join(webDirectory, "assets"),
  { recursive: true }
);
