// Rasterises public/logo.svg into the PWA icons. Run: npm run icons
import sharp from "sharp";
for (const [n, s] of [["icon-192", 192], ["icon-512", 512], ["apple-touch-icon", 180]])
  await sharp("public/logo.svg", { density: 300 }).resize(s, s).png().toFile(`public/${n}.png`);
