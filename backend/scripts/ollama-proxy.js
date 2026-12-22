// Local reverse proxy for Ollama: rewrites Host header so Ollama's
// DNS-rebinding protection accepts requests arriving via Tailscale Funnel.
// Listens on 127.0.0.1:11500 -> forwards to 127.0.0.1:11434.
const http = require('http');

const TARGET = { host: '127.0.0.1', port: 11434 };
const PORT = 11500;

http.createServer((req, res) => {
  const proxy = http.request(
    {
      host: TARGET.host,
      port: TARGET.port,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: `localhost:${TARGET.port}` },
    },
    (upstream) => {
      res.writeHead(upstream.statusCode, upstream.headers);
      upstream.pipe(res);
    }
  );
  proxy.on('error', () => {
    res.writeHead(502);
    res.end('ollama upstream unreachable');
  });
  req.pipe(proxy);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`ollama-proxy listening on 127.0.0.1:${PORT} -> ${TARGET.host}:${TARGET.port}`);
});
