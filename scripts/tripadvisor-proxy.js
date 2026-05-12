const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.TRIPADVISOR_PROXY_PORT || 8787);
const API_BASE = 'https://api.content.tripadvisor.com/api/v1';
const PROXY_PREFIX = '/tripadvisor';

function loadEnvFile() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value.replace(/^['"]|['"]$/g, '');
    }
  }
}

function setCorsHeaders(response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Accept,Content-Type');
  response.setHeader('Vary', 'Origin');
}

function sendJson(response, statusCode, body) {
  setCorsHeaders(response);
  response.writeHead(statusCode, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

function proxyTripadvisor(request, response, apiKey) {
  const incomingUrl = new URL(request.url, `http://${request.headers.host || `localhost:${PORT}`}`);
  const targetPath = incomingUrl.pathname.slice(PROXY_PREFIX.length);

  if (!targetPath.startsWith('/location/')) {
    sendJson(response, 404, { error: 'Unsupported Tripadvisor proxy route.' });
    return;
  }

  const targetUrl = new URL(`${API_BASE}${targetPath}`);
  incomingUrl.searchParams.forEach((value, key) => {
    if (key.toLowerCase() !== 'key') {
      targetUrl.searchParams.append(key, value);
    }
  });
  targetUrl.searchParams.set('key', apiKey);

  const upstream = https.request(
    targetUrl,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      timeout: 12000,
    },
    (upstreamResponse) => {
      setCorsHeaders(response);
      response.writeHead(upstreamResponse.statusCode || 502, {
        'Content-Type': upstreamResponse.headers['content-type'] || 'application/json',
        'Cache-Control': 'no-store',
      });
      upstreamResponse.pipe(response);
    }
  );

  upstream.on('timeout', () => {
    upstream.destroy(new Error('Tripadvisor request timed out.'));
  });

  upstream.on('error', (error) => {
    sendJson(response, 502, { error: error.message });
  });

  upstream.end();
}

loadEnvFile();

const apiKey = process.env.TRIPADVISOR_API_KEY || process.env.EXPO_PUBLIC_TRIPADVISOR_API_KEY;

const server = http.createServer((request, response) => {
  setCorsHeaders(response);

  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }

  const incomingUrl = new URL(request.url, `http://${request.headers.host || `localhost:${PORT}`}`);

  if (incomingUrl.pathname === '/health') {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method !== 'GET' || !incomingUrl.pathname.startsWith(PROXY_PREFIX)) {
    sendJson(response, 404, { error: 'Not found.' });
    return;
  }

  if (!apiKey) {
    sendJson(response, 500, { error: 'Missing Tripadvisor API key.' });
    return;
  }

  proxyTripadvisor(request, response, apiKey);
});

server.listen(PORT, () => {
  console.log(`Tripadvisor proxy ready on http://localhost:${PORT}${PROXY_PREFIX}`);
});
