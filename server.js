/**
 * Chess Platform — static host + PeerJS signaling server.
 *
 * A single HTTP server serves the site and the PeerJS broker (/peerjs),
 * so online multiplayer works out of the box: WebRTC moves/chat go P2P
 * between browsers, only the signaling handshake passes through this server.
 * If the static site is hosted elsewhere (e.g. GitHub Pages), the client
 * automatically falls back to the public PeerJS cloud (0.peerjs.com).
 */
const path = require('path');
const http = require('http');
const express = require('express');
const { ExpressPeerServer } = require('peer');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;

const app = express();
app.set('trust proxy', true);

// Static files; HTML is not cached so new builds are served immediately.
app.use(
  express.static(ROOT, {
    index: 'index.html',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (filePath.includes(`${path.sep}vendor${path.sep}`) || filePath.includes(`${path.sep}node_modules${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    },
  })
);

const server = http.createServer(app);

// PeerJS broker mounted at /peerjs:
//   HTTP API -> /peerjs/peerjs/id  (name JSON at /peerjs/)
//   WebSocket -> /peerjs/peerjs    (client uses path '/peerjs')
const peerServer = ExpressPeerServer(server, {
  path: '/',
  proxied: true,
  allow_discovery: false,
});
peerServer.on('connection', (client) => {
  console.log('[peerjs] client connected:', client.getId());
});
peerServer.on('disconnect', (client) => {
  console.log('[peerjs] client disconnected:', client.getId());
});
app.use('/peerjs', peerServer);

server.listen(PORT, HOST, () => {
  console.log(`♟ Chess Platform ready on http://${HOST}:${PORT}`);
  console.log(`  Signaling: same origin at /peerjs (WebRTC P2P for game traffic)`);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
