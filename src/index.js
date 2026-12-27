import express from "express";
import { createServer } from "node:http";
import { createProxyMiddleware } from "http-proxy-middleware";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { epoxyPath } from "@mercuryworkshop/epoxy-transport";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";
import wisp from "wisp-server-node";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicPath = path.join(__dirname, "../public");

const app = express();

// /pc-mode 用の転送設定（パス書き換えあり）
const pcProxy = createProxyMiddleware({
  target: "http://127.0.0.1:8081",
  changeOrigin: true,
  ws: true,
  pathRewrite: { "^/pc-mode": "" },
  on: {
    proxyRes: (proxyRes) => {
      delete proxyRes.headers["x-frame-options"];
      delete proxyRes.headers["content-security-policy"];
    },
  },
});

// KasmVNC がルート直下に要求する映像・音声・UIファイル用の転送設定
const kasmDirectProxy = createProxyMiddleware({
  target: "http://127.0.0.1:8081",
  changeOrigin: true,
  ws: true,
  on: {
    proxyRes: (proxyRes) => {
      delete proxyRes.headers["x-frame-options"];
      delete proxyRes.headers["content-security-policy"];
    },
  },
});

app.use("/pc-mode", pcProxy);
app.use(["/websockify", "/audio.js", "/kasmvnc.js", "/dist", "/vendor", "/app", "/core"], kasmDirectProxy);

app.use(express.static(publicPath));
app.use("/uv/", express.static(uvPath));
app.use("/epoxy/", express.static(epoxyPath));
app.use("/baremux/", express.static(baremuxPath));

app.use((req, res) => {
  res.status(404).send("Not Found");
});

const server = createServer();
server.on("request", (req, res) => app.handle(req, res));

server.on("upgrade", (req, socket, head) => {
  if (req.url.startsWith("/pc-mode")) {
    pcProxy.upgrade(req, socket, head);
  } else if (req.url.startsWith("/websockify")) {
    kasmDirectProxy.upgrade(req, socket, head);
  } else if (req.url.endsWith("/wisp/")) {
    socket.setNoDelay(true);
    wisp.routeRequest(req, socket, head);
  } else {
    socket.end();
  }
});

const port = parseInt(process.env.PORT || "8080", 10);
server.listen(port, "0.0.0.0", () => {
  console.log(`サーバー起動完了: http://localhost:${port}`);
});
