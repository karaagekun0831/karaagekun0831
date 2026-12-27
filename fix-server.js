const fs = require('fs');
let code = fs.readFileSync('src/index.js', 'utf8');

// 以前の中途半端な追加があれば掃除
code = code.replace(/const \{ createProxyMiddleware \} = require\('http-proxy-middleware'\);[\s\S]*?\}\);\n/g, '');
code = code.replace(/app\.use\("\/pc-mode", pcProxy\);\n?/g, '');
code = code.replace(/\s*if \(req\.url\.startsWith\("\/pc-mode"\)\) \{ pcProxy\.upgrade\(req, socket, head\); return; \}/g, '');

const header = `const { createProxyMiddleware } = require('http-proxy-middleware');
const pcProxy = createProxyMiddleware({
  target: 'http://127.0.0.1:8081',
  changeOrigin: true,
  ws: true,
  pathRewrite: { '^/pc-mode': '' },
  on: {
    proxyRes: (proxyRes) => {
      delete proxyRes.headers['x-frame-options'];
      delete proxyRes.headers['content-security-policy'];
    }
  }
});
`;

code = header + code;

// express() の直後に /pc-mode ルートを挿入
if (code.includes('const app = express();')) {
  code = code.replace('const app = express();', 'const app = express();\napp.use("/pc-mode", pcProxy);');
} else if (code.includes('let app = express();')) {
  code = code.replace('let app = express();', 'let app = express();\napp.use("/pc-mode", pcProxy);');
}

// WebSocket の upgrade 処理にも挿入
code = code.replace(
  /(server\.on\(['"]upgrade['"],\s*\(req,\s*socket,\s*head\)\s*=>\s*\{)/,
  '$1\n  if (req.url.startsWith("/pc-mode")) { pcProxy.upgrade(req, socket, head); return; }'
);

fs.writeFileSync('src/index.js', code);
console.log('=== 修正後の先頭15行 ===');
console.log(code.split('\n').slice(0, 15).join('\n'));
