import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.use(
  express.static(__dirname, {
    dotfiles: "ignore",
    index: "index.html",
    setHeaders: (res, filePath) => {
      if (filePath.endsWith("sw.js") && path.basename(filePath) === "sw.js") {
        res.setHeader("Service-Worker-Allowed", "/");
        res.setHeader("Cache-Control", "no-cache, must-revalidate");
      } else if (path.basename(filePath) === "firebase-messaging-sw.js") {
        res.setHeader("Cache-Control", "no-cache, must-revalidate");
      } else if (path.basename(filePath) === "app-version.json") {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
      } else if (filePath.endsWith("manifest.json")) {
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      }
    },
  })
);

app.use((req, res) => {
  if (req.method === "GET" && req.accepts("html") && !path.extname(req.path)) {
    res.sendFile(path.join(__dirname, "index.html"));
    return;
  }
  res.status(404).type("text/plain; charset=utf-8").send("Not Found");
});

app.listen(PORT, HOST, () => {
  console.log(`Rainbow Classes running at http://${HOST}:${PORT}`);
});
