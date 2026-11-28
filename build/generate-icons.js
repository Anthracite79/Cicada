import sharp from "sharp";
import { readFileSync, mkdirSync, rmSync } from "fs";
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const svg = readFileSync(path.join(__dirname, "icon.svg"));

async function run() {
  // Main icon.png (512x512) — used by Linux and as a fallback
  await sharp(svg)
    .resize(512, 512)
    .png()
    .toFile(path.join(__dirname, "icon.png"));
  console.log("  icon.png (512x512)");

  // Generate .icns for macOS using iconutil
  const iconset = path.join(__dirname, "icon.iconset");
  mkdirSync(iconset, { recursive: true });

  const macSizes = [
    { name: "icon_16x16.png", size: 16 },
    { name: "icon_16x16@2x.png", size: 32 },
    { name: "icon_32x32.png", size: 32 },
    { name: "icon_32x32@2x.png", size: 64 },
    { name: "icon_128x128.png", size: 128 },
    { name: "icon_128x128@2x.png", size: 256 },
    { name: "icon_256x256.png", size: 256 },
    { name: "icon_256x256@2x.png", size: 512 },
    { name: "icon_512x512.png", size: 512 },
    { name: "icon_512x512@2x.png", size: 1024 },
  ];

  for (const { name, size } of macSizes) {
    await sharp(svg).resize(size, size).png().toFile(path.join(iconset, name));
  }

  // Use spawnSync with fixed args — no shell, no user input, no injection risk
  const icnsResult = spawnSync("iconutil", [
    "-c",
    "icns",
    iconset,
    "-o",
    path.join(__dirname, "icon.icns"),
  ]);

  if (icnsResult.status === 0) {
    console.log("  icon.icns");
    rmSync(iconset, { recursive: true, force: true });
  } else {
    console.log("  iconutil not available — skipping .icns");
  }

  // Generate .ico for Windows (256x256 PNG renamed — electron-builder accepts this)
  await sharp(svg)
    .resize(256, 256)
    .png()
    .toFile(path.join(__dirname, "icon.ico"));
  console.log("  icon.ico");

  console.log("\nDone! Icons in build/");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
