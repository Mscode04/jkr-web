/**
 * generate-spa.mjs
 *
 * Generates a static index.html in .output/public from the client build assets
 * so the site can be deployed to GitHub Pages as a static SPA.
 */
import { readdirSync, writeFileSync, existsSync, copyFileSync } from "fs";
import { join, basename } from "path";
import { fileURLToPath } from "url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const root = join(__dirname, "..");
const publicDir = join(root, ".output", "public");
const assetsDir = join(publicDir, "assets");

if (!existsSync(assetsDir)) {
  console.error("ERROR: .output/public/assets not found. Run `vite build` first.");
  process.exit(1);
}

// Read the homepage from package.json to set the base path
let basePath = "/";
try {
  const pkg = JSON.parse(
    (await import("fs")).readFileSync(join(root, "package.json"), "utf-8")
  );
  if (pkg.homepage) {
    const url = new URL(pkg.homepage);
    basePath = url.pathname.endsWith("/") ? url.pathname : url.pathname + "/";
  }
} catch {
  // fallback to "/"
}

// Find built assets
const files = readdirSync(assetsDir);
const cssFiles = files.filter((f) => f.endsWith(".css"));
const jsFiles = files.filter((f) => f.endsWith(".js"));

// Sort JS files: main index entry should come last (it's the largest / app entry)
// The routes chunk should be loaded first
const jsFileSorted = jsFiles.sort((a, b) => {
  if (a.startsWith("index-")) return 1;
  if (b.startsWith("index-")) return -1;
  return 0;
});

const cssLinks = cssFiles
  .map((f) => `    <link rel="stylesheet" href="${basePath}assets/${f}">`)
  .join("\n");

const jsScripts = jsFileSorted
  .map((f) => `    <script type="module" src="${basePath}assets/${f}"></script>`)
  .join("\n");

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
  </head>
  <body>
    <div id="root"></div>
${jsScripts}
  </body>
</html>
`;

writeFileSync(join(publicDir, "index.html"), html, "utf-8");

// For GitHub Pages SPA routing: copy index.html as 404.html
// so all routes serve the same SPA shell
writeFileSync(join(publicDir, "404.html"), html, "utf-8");

// Create .nojekyll to prevent GitHub Pages from ignoring _-prefixed files
writeFileSync(join(publicDir, ".nojekyll"), "", "utf-8");

console.log("✓ Generated index.html and 404.html in .output/public");
console.log(`  Base path: ${basePath}`);
console.log(`  CSS files: ${cssFiles.join(", ")}`);
console.log(`  JS files: ${jsFileSorted.join(", ")}`);
