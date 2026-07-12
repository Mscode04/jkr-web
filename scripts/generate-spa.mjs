/**
 * generate-spa.mjs
 *
 * Pre-renders the TanStack Start SSR app into a static index.html
 * by spinning up the Nitro/Cloudflare worker locally via wrangler,
 * fetching the rendered page, and saving it for GitHub Pages.
 */
import { writeFileSync, readFileSync } from "fs";
import { join } from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const root = join(__dirname, "..");
const publicDir = join(root, ".output", "public");

// Read the homepage from package.json to set the base path
let basePath = "/";
try {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf-8"));
  if (pkg.homepage) {
    const url = new URL(pkg.homepage);
    basePath = url.pathname.endsWith("/") ? url.pathname : url.pathname + "/";
  }
} catch {
  // fallback to "/"
}

const PORT = 8787;

console.log("Starting wrangler dev to capture SSR output...");

const wranglerProcess = spawn(
  "npx",
  ["wrangler", "dev", "--port", String(PORT), "--config", ".output/server/wrangler.json"],
  {
    cwd: root,
    stdio: ["pipe", "pipe", "pipe"],
    shell: true,
    env: { ...process.env, NO_COLOR: "1" },
  }
);

let serverOutput = "";
wranglerProcess.stdout.on("data", (data) => {
  serverOutput += data.toString();
});
wranglerProcess.stderr.on("data", (data) => {
  serverOutput += data.toString();
});

// Wait for the server to start
async function waitForServer(url, maxAttempts = 40) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return res;
    } catch {
      // server not ready yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Server failed to start within timeout");
}

try {
  const serverUrl = `http://localhost:${PORT}/`;
  console.log(`Waiting for server at ${serverUrl}...`);

  const response = await waitForServer(serverUrl);
  let html = await response.text();

  console.log(`✓ Captured SSR output (${html.length} bytes)`);

  // Rewrite asset paths for the GitHub Pages base path
  // The SSR output uses root-relative paths like /assets/...
  // We need to rewrite them to /jkr-web/assets/...
  if (basePath !== "/") {
    // Rewrite href="/..." and src="/..." paths
    html = html.replace(/(href|src)="\/(assets\/)/g, `$1="${basePath}$2`);
    html = html.replace(/(href|src)="\/favicon\.ico"/g, `$1="${basePath}favicon.ico"`);
    // Rewrite dynamic import paths in inline scripts
    html = html.replace(/import\("\/assets\//g, `import("${basePath}assets/`);
    // Rewrite any JSON-embedded paths like "__head_start__" entries
    html = html.replace(/"\/assets\//g, `"${basePath}assets/`);
    html = html.replace(/"\/favicon\.ico"/g, `"${basePath}favicon.ico"`);
  }

  writeFileSync(join(publicDir, "index.html"), html, "utf-8");
  // 404.html serves the same SPA for client-side routing
  writeFileSync(join(publicDir, "404.html"), html, "utf-8");
  // .nojekyll prevents GitHub Pages from ignoring _-prefixed files
  writeFileSync(join(publicDir, ".nojekyll"), "", "utf-8");

  console.log("✓ Generated index.html and 404.html in .output/public");
  console.log(`  Base path: ${basePath}`);
} catch (err) {
  console.error("Failed to capture SSR output:", err.message);
  console.error("Server output:", serverOutput);
  process.exit(1);
} finally {
  // Kill the wrangler process tree
  try {
    process.kill(-wranglerProcess.pid);
  } catch {
    wranglerProcess.kill("SIGTERM");
  }
  await new Promise((r) => setTimeout(r, 1000));
  process.exit(0);
}
