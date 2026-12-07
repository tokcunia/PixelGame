const path = require("node:path");
const sharp = require("sharp");

const assets = path.resolve(__dirname, "..", "assets");

async function generate() {
  await sharp(path.join(assets, "icon.svg"))
    .resize(1024, 1024)
    .png()
    .toFile(path.join(assets, "icon-only.png"));

  await sharp(path.join(assets, "icon-foreground.svg"))
    .resize(1024, 1024)
    .png()
    .toFile(path.join(assets, "icon-foreground.png"));

  await sharp(path.join(assets, "icon-background.svg"))
    .resize(1024, 1024)
    .png()
    .toFile(path.join(assets, "icon-background.png"));

  await sharp(path.join(assets, "splash.svg"))
    .resize(2732, 2732, { fit: "contain" })
    .png()
    .toFile(path.join(assets, "splash.png"));
}

generate().catch(error => {
  console.error("Unable to generate source application artwork.", error);
  process.exitCode = 1;
});
