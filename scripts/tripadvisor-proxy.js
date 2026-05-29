const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.TRIPADVISOR_PROXY_PORT || 8787);
const API_BASE = 'https://api.content.tripadvisor.com/api/v1';
const PROXY_PREFIX = '/tripadvisor';
const TRAVIO_ICON_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAB0AAAAdCAIAAADZ8fBYAAAAJklEQVR42mMQFBShBWIYNXfU3FFzR80dNXfU3FFzR80dNXdQmQsAbFGxZ9zZS5MAAAAASUVORK5CYII=';
const TRAVIO_LOGO_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAKAAAAAyCAIAAABUA0cyAAAAaElEQVR42u3RoQ0AAAgEsd9/ViQCyRQY0uQmuGa69LhYAFiABViABViABRiwAAuwAAuwAAswYAEWYAEWYAEWYAEGLMACLMACLMACDFiABViABViABRiwAAuwAAuwAAuwAAMWYAEWYN21aEjjKXO+730AAAAASUVORK5CYII=';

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
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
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

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let raw = '';

    request.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Request body is too large.'));
        request.destroy();
      }
    });

    request.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body.'));
      }
    });

    request.on('error', reject);
  });
}

function safeFileName(value) {
  const cleaned = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return cleaned || 'travio-trip';
}

function readTextSecret(value, label) {
  if (!value) return null;
  const trimmed = value.trim();
  const resolvedPath = path.isAbsolute(trimmed) ? trimmed : path.join(process.cwd(), trimmed);

  if (fs.existsSync(resolvedPath)) {
    return fs.readFileSync(resolvedPath, 'utf8');
  }

  if (trimmed.includes('-----BEGIN') || trimmed.includes('\\n')) {
    return trimmed.replace(/\\n/g, '\n');
  }

  throw new Error(`${label} was provided but the file does not exist.`);
}

function fallbackPassModel(itinerary) {
  const days = Array.isArray(itinerary.days) ? itinerary.days : [];
  const stops = days.flatMap((day) => (Array.isArray(day.items) ? day.items : [])).slice(0, 6);

  return {
    brand: 'Travio',
    title: `${itinerary.destination || 'Your trip'} trip`,
    heading: itinerary.destination || 'Your trip',
    subheading: `${days.length} day${days.length === 1 ? '' : 's'} itinerary`,
    dateText: new Date(itinerary.createdAt || Date.now()).toLocaleDateString(),
    stopCountText: `${stops.length} stop${stops.length === 1 ? '' : 's'}`,
    stops: stops.map((item, index) => ({
      key: item.attractionId || `stop-${index + 1}`,
      order: item.travelOrder || index + 1,
      time: item.time || `Stop ${index + 1}`,
      title: item.placeName || 'Saved place',
      subtitle: [item.category, item.area, item.estimatedDuration].filter(Boolean).join(' · '),
      address: item.address,
      notes: item.notes,
      latitude: item.latitude,
      longitude: item.longitude,
    })),
    colours: {
      backgroundColor: '#211F24',
      foregroundColor: '#FFFCF7',
      labelColor: '#FFF6E8',
      accentColor: '#FF5F5A',
    },
    barcode: {
      message: `travio:${itinerary.id || 'itinerary'}`,
    },
    footerText: 'Travio Premium itinerary pass',
  };
}

function normalisePassModel(passModel, itinerary) {
  const fallback = fallbackPassModel(itinerary);
  return {
    ...fallback,
    ...(passModel && typeof passModel === 'object' ? passModel : {}),
    colours: {
      ...fallback.colours,
      ...(passModel?.colours || {}),
    },
    barcode: {
      ...fallback.barcode,
      ...(passModel?.barcode || {}),
    },
    stops: Array.isArray(passModel?.stops) && passModel.stops.length ? passModel.stops : fallback.stops,
  };
}

function hexToPassRgb(value, fallback) {
  const match = String(value || '').trim().match(/^#?([a-f0-9]{6})$/i);
  if (!match) return fallback;
  const raw = match[1];
  return `rgb(${parseInt(raw.slice(0, 2), 16)},${parseInt(raw.slice(2, 4), 16)},${parseInt(raw.slice(4, 6), 16)})`;
}

async function buildSignedAppleWalletPass(user, itinerary, passModel) {
  const { Template, constants } = await import('@walletpass/pass-js');
  const model = normalisePassModel(passModel, itinerary);
  const passTypeIdentifier = process.env.APPLE_WALLET_PASS_TYPE_ID?.trim();
  const teamIdentifier = process.env.APPLE_WALLET_TEAM_ID?.trim();
  const keyPassword = process.env.APPLE_WALLET_PRIVATE_KEY_PASSWORD || process.env.APPLE_WALLET_KEY_PASSWORD;
  const templateDir = process.env.APPLE_WALLET_TEMPLATE_DIR?.trim();
  const allowHttp = process.env.APPLE_WALLET_ALLOW_HTTP === 'true';

  if (!passTypeIdentifier || !teamIdentifier) {
    throw new Error('Apple Wallet pass signing is not configured. Set APPLE_WALLET_PASS_TYPE_ID and APPLE_WALLET_TEAM_ID.');
  }

  const template = templateDir
    ? await Template.load(path.isAbsolute(templateDir) ? templateDir : path.join(process.cwd(), templateDir), keyPassword, { allowHttp })
    : new Template('generic', {
        passTypeIdentifier,
        teamIdentifier,
        organizationName: 'Travio',
        description: 'Travio travel pass',
        logoText: model.brand || 'Travio',
        foregroundColor: hexToPassRgb(model.colours?.foregroundColor, 'rgb(255,255,255)'),
        backgroundColor: hexToPassRgb(model.colours?.backgroundColor, 'rgb(33,31,36)'),
        labelColor: hexToPassRgb(model.colours?.labelColor, 'rgb(248,244,236)'),
      }, undefined, undefined, { allowHttp });

  template.passTypeIdentifier = passTypeIdentifier;
  template.teamIdentifier = teamIdentifier;

  if (!templateDir) {
    await template.images.add('icon', Buffer.from(TRAVIO_ICON_PNG_BASE64, 'base64'), undefined, undefined, false);
    await template.images.add('logo', Buffer.from(TRAVIO_LOGO_PNG_BASE64, 'base64'), undefined, undefined, false);
  }

  const combinedPemPath = process.env.APPLE_WALLET_SIGNER_PEM_PATH || process.env.APPLE_WALLET_CERTIFICATE_AND_KEY_PATH;
  if (combinedPemPath) {
    await template.loadCertificate(path.isAbsolute(combinedPemPath) ? combinedPemPath : path.join(process.cwd(), combinedPemPath), keyPassword);
  } else {
    const certificatePem = readTextSecret(
      process.env.APPLE_WALLET_CERTIFICATE_PEM || process.env.APPLE_WALLET_CERTIFICATE_PEM_PATH,
      'APPLE_WALLET_CERTIFICATE_PEM_PATH'
    );
    const privateKeyPem = readTextSecret(
      process.env.APPLE_WALLET_PRIVATE_KEY_PEM || process.env.APPLE_WALLET_PRIVATE_KEY_PEM_PATH,
      'APPLE_WALLET_PRIVATE_KEY_PEM_PATH'
    );

    if (!certificatePem || !privateKeyPem) {
      throw new Error('Apple Wallet certificate is not configured. Set APPLE_WALLET_SIGNER_PEM_PATH, or certificate/private-key PEM env values.');
    }

    template.setCertificate(certificatePem, keyPassword);
    template.setPrivateKey(privateKeyPem, keyPassword);
  }

  const stops = Array.isArray(model.stops) ? model.stops.slice(0, 6) : [];
  const pass = template.createPass({
    serialNumber: `${user.id || 'user'}-${itinerary.id || Date.now()}`,
    description: model.title || `Travio travel pass for ${itinerary.destination || 'your trip'}`,
    logoText: model.brand || 'Travio',
  });

  pass.primaryFields.add({
    key: 'destination',
    label: 'Destination',
    value: model.heading || itinerary.destination || 'Your trip',
  });
  pass.secondaryFields.add({
    key: 'date',
    label: 'Date',
    value: model.dateText || new Date(itinerary.createdAt || Date.now()).toLocaleDateString(),
  });
  pass.secondaryFields.add({
    key: 'stops',
    label: 'Stops',
    value: model.stopCountText || String(stops.length),
  });
  stops.slice(0, 3).forEach((item, index) => {
    pass.auxiliaryFields.add({
      key: `stop-${index + 1}`,
      label: item.time || `Stop ${index + 1}`,
      value: item.title || 'Saved place',
    });
  });
  pass.backFields.add({
    key: 'summary',
    label: 'Itinerary',
    value: stops.map((item, index) => {
      const title = item.title || 'Saved place';
      const detail = [item.subtitle, item.address, item.notes].filter(Boolean).join(' · ');
      return `${item.time || `Stop ${index + 1}`}: ${title}${detail ? `\n${detail}` : ''}`;
    }).join('\n\n') || 'Travio itinerary',
  });
  pass.backFields.add({
    key: 'footer',
    label: 'Travio',
    value: model.footerText || 'Travio Premium itinerary pass',
  });
  pass.barcodes = [
    {
      format: constants.barcodeFormat.QR,
      message: model.barcode?.message || `travio:${user.id || 'user'}:${itinerary.id || 'itinerary'}`,
      messageEncoding: 'iso-8859-1',
    },
  ];

  const firstStop = stops.find((item) => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)));
  if (firstStop) {
    pass.addLocation({ latitude: Number(firstStop.latitude), longitude: Number(firstStop.longitude) }, firstStop.title || 'Travio stop');
  }

  return {
    buffer: await pass.asBuffer(),
    mimeType: constants.PASS_MIME_TYPE,
  };
}

async function createAppleWalletPass(request, response) {
  let body;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    sendJson(response, 400, { message: error.message });
    return;
  }

  if (!body.user?.isPremium) {
    sendJson(response, 403, { message: 'Apple Wallet exports require Premium.' });
    return;
  }

  if (!body.itinerary) {
    sendJson(response, 400, { message: 'Itinerary is required.' });
    return;
  }

  const passModel = normalisePassModel(body.passModel, body.itinerary);
  const fileName = `${safeFileName(passModel.heading || body.itinerary.destination)}-travio.pkpass`;
  try {
    const pass = await buildSignedAppleWalletPass(body.user, body.itinerary, passModel);
    setCorsHeaders(response);
    response.writeHead(200, {
      'Content-Type': pass.mimeType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Cache-Control': 'no-store',
    });
    response.end(pass.buffer);
  } catch (error) {
    sendJson(response, 500, { message: error instanceof Error ? error.message : 'Apple Wallet pass generation failed.' });
  }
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

  if (incomingUrl.pathname === '/apple-wallet/pass') {
    if (request.method !== 'POST') {
      sendJson(response, 405, { error: 'Method not allowed.' });
      return;
    }

    void createAppleWalletPass(request, response);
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
  console.log(`Travio backend ready on http://localhost:${PORT} (${PROXY_PREFIX}, /apple-wallet/pass)`);
});
