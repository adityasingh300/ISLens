'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const ROOT_DIR = __dirname;
const WEB_DIR = path.join(ROOT_DIR, 'web');
const SCREENSHOTS_DIR = path.join(ROOT_DIR, 'screenshots');
const ASSETS_DIR = path.join(ROOT_DIR, 'app', 'src', 'main', 'assets');

const PLAY_STORE_URL =
  process.env.PLAY_STORE_URL ||
  'https://play.google.com/store/apps/details?id=com.islvision.islens&hl=en_IN';

const SMOOTHING_FRAMES = 7;
const CONFIDENCE_THRESHOLD = 0.85;
const CONFIDENCE_GAP_THRESHOLD = 0.25;

// Matches LanguageManager.java (58 languages)
const LANGUAGES = {
  English: 'en',
  Hindi: 'hi',
  Bengali: 'bn',
  Telugu: 'te',
  Marathi: 'mr',
  Tamil: 'ta',
  Gujarati: 'gu',
  Kannada: 'kn',
  Malayalam: 'ml',
  Punjabi: 'pa',
  Urdu: 'ur',
  Afrikaans: 'af',
  Arabic: 'ar',
  Belarusian: 'be',
  Bulgarian: 'bg',
  Catalan: 'ca',
  Chinese: 'zh',
  Croatian: 'hr',
  Czech: 'cs',
  Danish: 'da',
  Dutch: 'nl',
  Estonian: 'et',
  Finnish: 'fi',
  French: 'fr',
  Galician: 'gl',
  Georgian: 'ka',
  German: 'de',
  Greek: 'el',
  Hebrew: 'he',
  Hungarian: 'hu',
  Icelandic: 'is',
  Indonesian: 'id',
  Italian: 'it',
  Japanese: 'ja',
  Korean: 'ko',
  Latvian: 'lv',
  Lithuanian: 'lt',
  Macedonian: 'mk',
  Malay: 'ms',
  Maltese: 'mt',
  Norwegian: 'no',
  Persian: 'fa',
  Polish: 'pl',
  Portuguese: 'pt',
  Romanian: 'ro',
  Russian: 'ru',
  Serbian: 'sr',
  Slovak: 'sk',
  Slovenian: 'sl',
  Spanish: 'es',
  Swahili: 'sw',
  Swedish: 'sv',
  Tagalog: 'tl',
  Thai: 'th',
  Turkish: 'tr',
  Ukrainian: 'uk',
  Vietnamese: 'vi',
  Welsh: 'cy',
};

// Offline phrase fallback dictionary so demos work cleanly without internet
const OFFLINE_PHRASES = {
  hi: { HELLO: 'नमस्ते', THANK: 'धन्यवाद', HELP: 'मदद', YES: 'हाँ', NO: 'नहीं', GOOD: 'अच्छा', MORNING: 'सुप्रभात' },
  es: { HELLO: 'HOLA', THANK: 'GRACIAS', HELP: 'AYUDA', YES: 'SÍ', NO: 'NO', GOOD: 'BUENO', MORNING: 'MAÑANA' },
  fr: { HELLO: 'BONJOUR', THANK: 'MERCI', HELP: 'AIDE', YES: 'OUI', NO: 'NON', GOOD: 'BON', MORNING: 'MATIN' },
  de: { HELLO: 'HALLO', THANK: 'DANKE', HELP: 'HILFE', YES: 'JA', NO: 'NEIN', GOOD: 'GUT', MORNING: 'MORGEN' },
  ta: { HELLO: 'வணக்கம்', THANK: 'நன்றி', HELP: 'உதவி', YES: 'ஆம்', NO: 'இல்லை' },
  bn: { HELLO: 'নমস্কার', THANK: 'ধন্যবাদ', HELP: 'সাহায্য', YES: 'হ্যাঁ', NO: 'না' },
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Mirrors SignLanguageClassifier.java 7-frame smoothing + confidence-gap stabilization.
 */
class FrameSmoother {
  constructor() {
    this.recentLabels = [];
    this.recentConfidences = [];
  }

  pushFrame(label, confidence, secondConfidence = 0) {
    const normalizedLabel = String(label || '').trim().toUpperCase();
    const conf = Number(confidence) || 0;
    const gap = conf - (Number(secondConfidence) || 0);

    this.recentLabels.push(normalizedLabel);
    this.recentConfidences.push(conf);

    if (this.recentLabels.length > SMOOTHING_FRAMES) {
      this.recentLabels.shift();
      this.recentConfidences.shift();
    }

    const counts = new Map();
    for (const item of this.recentLabels) {
      counts.set(item, (counts.get(item) || 0) + 1);
    }

    let stableLabel = null;
    let maxCount = 0;
    for (const [k, count] of counts.entries()) {
      if (count > maxCount) {
        maxCount = count;
        stableLabel = k;
      }
    }

    const avgConf =
      this.recentConfidences.reduce((sum, v) => sum + v, 0) /
      this.recentConfidences.length;

    const hasQuorum =
      this.recentLabels.length >= SMOOTHING_FRAMES && maxCount >= 5;
    const isStable =
      hasQuorum &&
      gap > CONFIDENCE_GAP_THRESHOLD &&
      avgConf > CONFIDENCE_THRESHOLD;

    return {
      label: isStable ? stableLabel : normalizedLabel,
      confidence: Number(conf.toFixed(4)),
      confidencePercent: Math.round(conf * 100),
      confidenceGap: Number(gap.toFixed(4)),
      windowSize: this.recentLabels.length,
      requiredFrames: SMOOTHING_FRAMES,
      stable: isStable,
    };
  }

  reset() {
    this.recentLabels = [];
    this.recentConfidences = [];
  }
}

function getModelMetadata() {
  const labelsPath = path.join(ASSETS_DIR, 'labels.txt');
  const tflitePath = path.join(ASSETS_DIR, 'isl_ultimate.tflite');
  const handModelPath = path.join(ASSETS_DIR, 'hand_landmarker.task');

  let labels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  if (fs.existsSync(labelsPath)) {
    labels = fs
      .readFileSync(labelsPath, 'utf8')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const statSizeMb = (filePath) => {
    if (!fs.existsSync(filePath)) return null;
    const bytes = fs.statSync(filePath).size;
    return Number((bytes / (1024 * 1024)).toFixed(2));
  };

  return {
    appName: 'ISLens',
    packageName: 'com.islvision.islens',
    playStoreUrl: PLAY_STORE_URL,
    architecture: 'MobileNetV2 + MediaPipe 21-Keypoint ROI Cropping',
    inputShape: '224x224x3 RGB float32',
    smoothingFrames: SMOOTHING_FRAMES,
    confidenceThreshold: CONFIDENCE_THRESHOLD,
    labelsCount: labels.length,
    labels,
    assets: {
      tfliteModel: {
        file: 'isl_ultimate.tflite',
        present: fs.existsSync(tflitePath),
        sizeMb: statSizeMb(tflitePath),
      },
      handLandmarker: {
        file: 'hand_landmarker.task',
        present: fs.existsSync(handModelPath),
        sizeMb: statSizeMb(handModelPath),
      },
    },
  };
}

function translateOfflineFallback(text, targetLang) {
  const clean = String(text || '').trim();
  if (!clean || !targetLang || targetLang === 'en') {
    return { translatedText: clean, provider: 'identity', offlineFallback: false };
  }
  const dict = OFFLINE_PHRASES[targetLang] || {};
  const words = clean.split(/\s+/).map((w) => dict[w.toUpperCase()] || w);
  const translated = words.join(' ');
  const langLabel =
    Object.keys(LANGUAGES).find((k) => LANGUAGES[k] === targetLang) || targetLang;
  const changed = translated.toUpperCase() !== clean.toUpperCase();
  return {
    translatedText: changed ? translated : `${clean} [${langLabel}]`,
    provider: 'offline-fallback',
    offlineFallback: true,
  };
}

async function translateText(text, targetLang) {
  const clean = String(text || '').trim();
  if (!clean || !targetLang || targetLang === 'en') {
    return { translatedText: clean, provider: 'identity', offlineFallback: false };
  }
  if (typeof fetch !== 'function') {
    return translateOfflineFallback(clean, targetLang);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const apiUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=${encodeURIComponent(`en|${targetLang}`)}`;
    const res = await fetch(apiUrl, {
      headers: { 'User-Agent': 'ISLens-WebStudio/2.1' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    const out = payload?.responseData?.translatedText;
    if (out && !String(out).toUpperCase().startsWith('MYMEMORY WARNING')) {
      return { translatedText: out, provider: 'mymemory', offlineFallback: false };
    }
  } catch {
    // Fallback cleanly when offline or rate-limited
  } finally {
    clearTimeout(timer);
  }

  return translateOfflineFallback(clean, targetLang);
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(baseDir, relPath, res) {
  const normalized = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.resolve(baseDir, normalized);
  if (!fullPath.startsWith(path.resolve(baseDir))) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  });
  fs.createReadStream(fullPath).pipe(res);
}

function createISLensApp() {
  const smoother = new FrameSmoother();
  const historyStore = [
    {
      id: 'seed-1',
      sentence: 'HELLO WORLD',
      targetLangCode: 'hi',
      translatedSentence: 'नमस्ते WORLD',
      timestamp: '28 Nov 2026  00:10',
    },
    {
      id: 'seed-2',
      sentence: 'GOOD MORNING',
      targetLangCode: 'en',
      translatedSentence: 'GOOD MORNING',
      timestamp: '28 Nov 2026  00:12',
    },
  ];

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          status: 'ok',
          service: 'ISLens Companion Web Studio',
          version: '2.1.0',
          playStoreUrl: PLAY_STORE_URL,
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/model-info') {
        sendJson(res, 200, getModelMetadata());
        return;
      }

      if (req.method === 'GET' && pathname === '/api/languages') {
        sendJson(res, 200, { count: Object.keys(LANGUAGES).length, languages: LANGUAGES });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/classify-frame') {
        const body = await readJsonBody(req);
        if (body.reset) smoother.reset();
        if (!body.label) {
          sendJson(res, 400, { error: 'label is required' });
          return;
        }
        const result = smoother.pushFrame(body.label, body.confidence, body.secondConfidence);
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/translate') {
        const body = await readJsonBody(req);
        const translated = await translateText(body.text || '', body.targetLang || 'en');
        sendJson(res, 200, translated);
        return;
      }

      if (req.method === 'GET' && pathname === '/api/history') {
        const q = (url.searchParams.get('q') || '').trim().toLowerCase();
        const filtered = q
          ? historyStore.filter(
              (item) =>
                item.sentence.toLowerCase().includes(q) ||
                (item.translatedSentence || '').toLowerCase().includes(q) ||
                item.timestamp.toLowerCase().includes(q)
            )
          : historyStore;
        sendJson(res, 200, { items: filtered });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/history') {
        const body = await readJsonBody(req);
        const sentence = String(body.sentence || '').trim();
        if (!sentence) {
          sendJson(res, 400, { error: 'sentence is required' });
          return;
        }
        const entry = {
          id: `hist-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          sentence,
          targetLangCode: String(body.targetLangCode || 'en'),
          translatedSentence: String(body.translatedSentence || sentence),
          timestamp: new Date().toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
        historyStore.unshift(entry);
        sendJson(res, 201, { item: entry });
        return;
      }

      if (req.method === 'DELETE' && pathname === '/api/history') {
        historyStore.length = 0;
        sendJson(res, 200, { cleared: true });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/history/')) {
        const id = decodeURIComponent(pathname.slice('/api/history/'.length));
        const idx = historyStore.findIndex((item) => item.id === id);
        if (idx === -1) {
          sendJson(res, 404, { error: 'History item not found' });
          return;
        }
        historyStore.splice(idx, 1);
        sendJson(res, 200, { deleted: id });
        return;
      }

      if (req.method === 'GET' && pathname.startsWith('/screenshots/')) {
        const fileName = decodeURIComponent(pathname.slice('/screenshots/'.length));
        serveStaticFile(SCREENSHOTS_DIR, fileName, res);
        return;
      }

      if (req.method === 'GET') {
        const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        serveStaticFile(WEB_DIR, rel, res);
        return;
      }

      sendJson(res, 405, { error: 'Method not allowed' });
    } catch (err) {
      sendJson(res, err.message === 'Invalid JSON body' ? 400 : 500, {
        error: err.message || 'Server error',
      });
    }
  });

  return server;
}

function startServer(port = Number(process.env.PORT) || 3000) {
  const server = createISLensApp();
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        port: addr.port,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

if (require.main === module) {
  startServer().then(({ port }) => {
    console.log(`ISLens Companion Web Studio running at http://127.0.0.1:${port}`);
    console.log(`Play Store Live App: ${PLAY_STORE_URL}`);
  });
}

module.exports = {
  LANGUAGES,
  PLAY_STORE_URL,
  FrameSmoother,
  getModelMetadata,
  translateOfflineFallback,
  createISLensApp,
  startServer,
};
