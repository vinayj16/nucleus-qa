// Loopback-only CONNECT bridge: Chromium -> 127.0.0.1 -> authenticated sandbox proxy.
// Credentials are read from the https_proxy env var and never logged.
const net = require('net');
const tls = require('tls');

const p = new URL(process.env.https_proxy);
const auth = 'Basic ' + Buffer.from(
  decodeURIComponent(p.username) + ':' + decodeURIComponent(p.password)
).toString('base64');

const PORT = 13789;

const server = net.createServer(clientSocket => {
  let buffer = Buffer.alloc(0);
  let established = false;
  let upstream = null;

  clientSocket.on('data', chunk => {
    if (established) {
      upstream.write(chunk);
      return;
    }
    buffer = Buffer.concat([buffer, chunk]);
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd === -1) return;

    const header = buffer.slice(0, headerEnd).toString('latin1');
    const rest = buffer.slice(headerEnd + 4);
    const connectMatch = header.match(/^CONNECT (\S+) HTTP\/1\.[01]/);
    if (!connectMatch) {
      clientSocket.end('HTTP/1.1 405 Method Not Allowed\r\n\r\n');
      return;
    }
    const target = connectMatch[1];

    upstream = tls.connect({
      host: p.hostname,
      port: Number(p.port) || 443,
      servername: p.hostname,
    }, () => {
      upstream.write(
        `CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\nProxy-Authorization: ${auth}\r\n\r\n`
      );
    });

    let upstreamBuffer = Buffer.alloc(0);
    let tunnelReady = false;
    upstream.on('data', data => {
      if (tunnelReady) {
        clientSocket.write(data);
        return;
      }
      upstreamBuffer = Buffer.concat([upstreamBuffer, data]);
      const end = upstreamBuffer.indexOf('\r\n\r\n');
      if (end === -1) return;
      const responseHead = upstreamBuffer.slice(0, end).toString('latin1');
      const statusMatch = responseHead.match(/^HTTP\/1\.[01] (\d{3})/);
      if (!statusMatch || statusMatch[1] !== '200') {
        clientSocket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
        upstream.end();
        return;
      }
      tunnelReady = true;
      established = true;
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      const remaining = Buffer.concat([upstreamBuffer.slice(end + 4), rest]);
      if (remaining.length) clientSocket.write(remaining);
    });
    upstream.on('error', () => clientSocket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n'));
    upstream.on('close', () => clientSocket.end());
    clientSocket.on('error', () => upstream && upstream.end());
  });

  clientSocket.on('error', () => {});
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`bridge listening on 127.0.0.1:${PORT}`);
});
