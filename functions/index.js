const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { setGlobalOptions } = require('firebase-functions/v2');

initializeApp();
setGlobalOptions({ region: 'asia-southeast2', maxInstances: 10 });
const gasUrl = defineSecret('GAS_WEBAPP_URL');
const bridgeSecret = defineSecret('GAS_BRIDGE_SECRET');
const allowedEmails = (process.env.ALLOWED_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
const actions = new Set(['getSheetData','getTableSummary','getShipmentStockReconciliation','getClrFeedingOperationalReport','getClrFeedingHistory','getClrSackFeedingShipments','getClrPenMovementHistory','findMasterEartag','getSalesActivityLog']);

exports.api = onRequest({ cors: true, secrets: [gasUrl, bridgeSecret] }, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST required' });
  try {
    const token = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
    if (!token) return res.status(401).json({ error: 'Authentication required' });
    const user = await getAuth().verifyIdToken(token[1], true);
    if (!user.email_verified || !allowedEmails.includes((user.email || '').toLowerCase())) return res.status(403).json({ error: 'Account is not authorized' });
    const { action, args = [] } = req.body || {};
    if (!actions.has(action) || !Array.isArray(args) || args.length > 5) return res.status(400).json({ error: 'Unsupported request' });
    const upstream = await fetch(gasUrl.value(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, args, bridgeSecret: bridgeSecret.value() }) });
    const result = await upstream.json();
    return res.status(upstream.ok ? 200 : 502).json(result);
  } catch (error) {
    console.error('API request failed:', error.message);
    return res.status(401).json({ error: 'Request could not be authorized or completed' });
  }
});
