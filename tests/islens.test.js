'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  LANGUAGES,
  PLAY_STORE_URL,
  FrameSmoother,
  getModelMetadata,
  translateOfflineFallback,
  startServer,
} = require('../server');

test('FrameSmoother locks prediction after 7 consistent high-confidence frames', () => {
  const smoother = new FrameSmoother();
  for (let i = 0; i < 6; i++) {
    const step = smoother.pushFrame('A', 0.94, 0.02);
    assert.equal(step.stable, false);
  }
  const locked = smoother.pushFrame('A', 0.95, 0.02);
  assert.equal(locked.stable, true);
  assert.equal(locked.label, 'A');
  assert.equal(locked.confidencePercent, 95);
});

test('Model metadata and language catalog reflect bundled Android assets and 58 languages', () => {
  const meta = getModelMetadata();
  assert.equal(meta.packageName, 'com.islvision.islens');
  assert.equal(meta.labelsCount, 26);
  assert.equal(meta.assets.tfliteModel.present, true);
  assert.equal(meta.assets.handLandmarker.present, true);
  assert.ok(Object.keys(LANGUAGES).length >= 55);
  assert.ok(PLAY_STORE_URL.includes('com.islvision.islens'));

  const tr = translateOfflineFallback('HELLO', 'hi');
  assert.equal(tr.translatedText, 'नमस्ते');
});

test('ISLens Web Studio HTTP API end-to-end flow', async (t) => {
  const app = await startServer(0);
  t.after(() => app.close());
  const baseUrl = `http://127.0.0.1:${app.port}`;

  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.ok(health.playStoreUrl.includes('com.islvision.islens'));

  const pageRes = await fetch(`${baseUrl}/`);
  assert.equal(pageRes.status, 200);
  const html = await pageRes.text();
  assert.ok(html.includes('ISLens'));

  // Classify 7 frames -> stable lock
  let finalResult;
  for (let i = 0; i < 7; i++) {
    const r = await fetch(`${baseUrl}/api/classify-frame`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'L', confidence: 0.93, secondConfidence: 0.04, reset: i === 0 }),
    });
    assert.equal(r.status, 200);
    finalResult = await r.json();
  }
  assert.equal(finalResult.stable, true);
  assert.equal(finalResult.label, 'L');

  // Save + search + delete history item
  const createRes = await fetch(`${baseUrl}/api/history`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sentence: 'TESTING ISLENS', targetLangCode: 'en', translatedSentence: 'TESTING ISLENS' }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();

  const searchRes = await fetch(`${baseUrl}/api/history?q=TESTING`);
  assert.equal(searchRes.status, 200);
  const searched = await searchRes.json();
  assert.equal(searched.items.length, 1);

  const delRes = await fetch(`${baseUrl}/api/history/${encodeURIComponent(created.item.id)}`, {
    method: 'DELETE',
  });
  assert.equal(delRes.status, 200);

  // Path traversal guard
  const evilRes = await fetch(`${baseUrl}/screenshots/..%2Fserver.js`);
  assert.ok(evilRes.status === 403 || evilRes.status === 404);
});
