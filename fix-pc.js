const fs = require('fs');

let serverCode = fs.readFileSync('src/index.js', 'utf8');
if (!serverCode.includes('createProxyMiddleware')) {
  const proxySetup = `
const { createProxyMiddleware } = require('http-proxy-middleware');
const pcProxy = createProxyMiddleware({
  target: 'http://127.0.0.1:8081',
  changeOrigin: true,
  ws: true,
  pathRewrite: { '^/pc-mode': '' },
  onProxyRes: (proxyRes) => {
    delete proxyRes.headers['x-frame-options'];
    delete proxyRes.headers['content-security-policy'];
  }
});
`;
  serverCode = proxySetup + serverCode;
  serverCode = serverCode.replace(
    /(app\.use\(express\.static.*?\);)/,
    '$1\napp.use("/pc-mode", pcProxy);'
  );
  serverCode = serverCode.replace(
    /(server\.on\(['"]upgrade['"],\s*\(req,\s*socket,\s*head\)\s*=>\s*\{)/,
    '$1\n  if (req.url.startsWith("/pc-mode")) { pcProxy.upgrade(req, socket, head); return; }'
  );
  fs.writeFileSync('src/index.js', serverCode);
}

let htmlCode = fs.readFileSync('public/index.html', 'utf8');
htmlCode = htmlCode.replace(
  "const pcUrl = location.origin.replace('-8080.', '-8081.');",
  "const pcUrl = '/pc-mode/';"
);
fs.writeFileSync('public/index.html', htmlCode);
console.log('PCモードの中継設定が完了しました！');
