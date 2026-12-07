// Run the Worker locally for development: node proxy/dev-server.mjs ../.env  -> http://localhost:8787
// Reads COINGECKO_API_KEY from the given env file; the key never leaves this machine except to CoinGecko.
import fs from 'node:fs'
import http from 'node:http'

import worker from './worker.js'

const key = fs.readFileSync(process.argv[2] ?? '../.env', 'utf8').match(/^COINGECKO_API_KEY=(.+)$/m)[1].trim()
const port = Number(process.env.PORT ?? 8787)

http
  .createServer(async (req, res) => {
    const r = await worker.fetch(new Request(`http://localhost:${port}${req.url}`), { CG_KEY: key }, { waitUntil() {} })
    console.log(new Date().toISOString().slice(11, 19), r.status, req.socket.remoteAddress, req.url.slice(0, 90))
    res.writeHead(r.status, Object.fromEntries(r.headers))
    res.end(Buffer.from(await r.arrayBuffer()))
  })
  .listen(port, '0.0.0.0', () => console.log(`proxy on http://localhost:${port}`))
