/**
 * generate-spa.mjs
 *
 * Generates a static index.html in .output/public that works with
 * TanStack Start's hydrateRoot(document, ...) client entry.
 * 
 * The HTML must match the RootShell structure: <html><head>...</head><body>...</body></html>
 * React will hydrate and take over rendering from there.
 */
import { readdirSync, writeFileSync, readFileSync, existsSync } from "fs";
import { join } from "path";
import { fileURLToPath } from "url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const root = join(__dirname, "..");
const publicDir = join(root, ".output", "public");
const assetsDir = join(publicDir, "assets");

if (!existsSync(assetsDir)) {
  console.error("ERROR: .output/public/assets not found. Run `vite build` first.");
  process.exit(1);
}

// Read the base path from vite config output
// Vite with base: "/jkr-web/" will output assets with that prefix
let basePath = "/jkr-web/";

// Find built assets
const files = readdirSync(assetsDir);
const cssFiles = files.filter((f) => f.endsWith(".css"));
const jsFiles = files.filter((f) => f.endsWith(".js"));

// Sort: routes chunk first, index entry last
const jsFileSorted = jsFiles.sort((a, b) => {
  if (a.startsWith("index-")) return 1;
  if (b.startsWith("index-")) return -1;
  return 0;
});

const cssLinks = cssFiles
  .map((f) => `    <link rel="stylesheet" href="${basePath}assets/${f}">`)
  .join("\n");

const modulePreloads = jsFileSorted
  .map((f) => `    <link rel="modulepreload" href="${basePath}assets/${f}">`)
  .join("\n");

const jsScripts = jsFileSorted
  .map((f) => `    <script type="module" crossorigin src="${basePath}assets/${f}"></script>`)
  .join("\n");

// The HTML structure must match what RootShell renders:
// <html lang="en"><head><HeadContent/></head><body>{children}<Scripts/></body></html>
//
// hydrateRoot(document, ...) takes over the entire document.
// React 18+ will reconcile mismatches and render the app client-side.
// The key is having the right <html><head><body> structure with assets loaded.
const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Aflah C P — Sales Strategist & Corporate Trainer</title>
    <meta name="description" content="Aflah C P: sales strategist, corporate trainer & business mentor. 7+ years turning sales psychology into systems that produce measurable results.">
    <meta name="author" content="Aflah C P">
    <meta property="og:title" content="Aflah C P — Sales Strategist & Corporate Trainer">
    <meta property="og:description" content="Sales psychology, leadership development & business growth training. 1000+ professionals trained across 25+ businesses.">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="${basePath}favicon.ico" type="image/x-icon">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=Instrument+Serif:ital@0;1&family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Inter+Tight:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">
${cssLinks}
${modulePreloads}
  </head>
  <body>
${jsScripts}
  </body>
</html>
`;

writeFileSync(join(publicDir, "index.html"), html, "utf-8");
// 404.html serves the same SPA shell for client-side routing on GitHub Pages
writeFileSync(join(publicDir, "404.html"), html, "utf-8");
// .nojekyll prevents GitHub Pages from ignoring _-prefixed files
writeFileSync(join(publicDir, ".nojekyll"), "", "utf-8");

console.log("✓ Generated index.html and 404.html in .output/public");
console.log(`  Base path: ${basePath}`);
console.log(`  CSS files: ${cssFiles.join(", ")}`);
console.log(`  JS files: ${jsFileSorted.join(", ")}`);
