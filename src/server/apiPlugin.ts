import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createInitialDatabaseState,
  registerCustomerWithOtpChallenge,
  createCustomerByStaffManually,
  verifyEmailOtpChallenge,
  authenticateCustomerLogin,
  resendEmailOtpChallenge,
  addDependentChild,
  linkIndependentChildAccount,
  submitSubscriptionRequest,
  reviewAndActivateSubscriptionRequest,
  recordSportsSessionAttendance,
  reverseSportsSessionAttendance,
  performMembershipLifecycleOperation,
  toggleArchiveCustomerProfile,
  assignCustomerPendingSubscriptionByStaff,
  type LifeGymDatabaseState,
} from '../lib/domainEngine.ts';

const STATE_FILE_PATH = path.join(os.tmpdir(), 'lifegym-persisted-state-v5.json');

declare global {
  var _lifeGymServerState: LifeGymDatabaseState | undefined;
  var _lifeGymRateLimits: Map<string, { count: number; resetAt: number }> | undefined;
}

function saveServerState(state: LifeGymDatabaseState): void {
  global._lifeGymServerState = state;
  try {
    fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(state), 'utf-8');
  } catch {
    // ignore fs errors
  }
}

function getServerState(): LifeGymDatabaseState {
  if (!global._lifeGymServerState) {
    try {
      if (fs.existsSync(STATE_FILE_PATH)) {
        const raw = fs.readFileSync(STATE_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.customerProfiles) && parsed.cmsContent) {
          global._lifeGymServerState = parsed;
          return global._lifeGymServerState!;
        }
      }
    } catch {
      // ignore corrupted file and recreate
    }
    const initial = createInitialDatabaseState();
    saveServerState(initial);
  }
  return global._lifeGymServerState!;
}

function checkRateLimit(key: string, maxRequests = 30, windowMs = 60_000): boolean {
  if (!global._lifeGymRateLimits) {
    global._lifeGymRateLimits = new Map();
  }
  const now = Date.now();
  const entry = global._lifeGymRateLimits.get(key);
  if (!entry || now > entry.resetAt) {
    global._lifeGymRateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 2_500_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

export function lifeGymApiPlugin(): Plugin {
  return {
    name: 'lifegym-backend-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        if (url === '/sitemap.xml' && req.method === 'GET') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          res.end(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://lifegym.sa/</loc><priority>1.0</priority></url>
  <url><loc>https://lifegym.sa/#gym-plans</loc><priority>0.9</priority></url>
  <url><loc>https://lifegym.sa/#martial-arts</loc><priority>0.9</priority></url>
  <url><loc>https://lifegym.sa/#contact</loc><priority>0.8</priority></url>
</urlset>`);
          return;
        }

        if (!url.startsWith('/api/')) {
          return next();
        }

        // This preview API exposes whole-state data and is not a production backend.
        // Fail closed unless explicitly enabled for local development.
        const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host || '');
        const localPeer = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '');
        if (process.env.NODE_ENV === 'production' || process.env.LIFEGYM_ENABLE_LOCAL_PREVIEW_API !== 'true' || !localHost || !localPeer) {
          return sendJson(res, 403, { ok: false, error: 'Preview API unavailable' });
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          const origin = req.headers.origin;
          if (origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host) {
            return sendJson(res, 403, { ok: false, error: 'Forbidden' });
          }
        }

        const clientIp = req.socket.remoteAddress || 'local';

        try {
          const state = getServerState();
          if (url === '/api/state' && req.method === 'GET') {
            return sendJson(res, 200, { ok: true, state });
          }

          if (url === '/api/state/restore' && req.method === 'POST') {
            const body = await readJsonBody(req);
            if (body?.state && Array.isArray(body.state.customerProfiles) && body.state.cmsContent) {
              saveServerState(body.state);
              return sendJson(res, 200, { ok: true, state: body.state });
            }
            return sendJson(res, 400, { ok: false, error: 'Invalid state payload' });
          }

          if (url === '/api/auth/register' && req.method === 'POST') {
            if (!checkRateLimit(`otp_reg_${clientIp}`, 15, 60_000)) {
              return sendJson(res, 429, {
                ok: false,
                error: 'تم تجاوز الحد المسموح من المحاولات (Rate Limit). يرجى الانتظار دقيقة واحدة.',
              });
            }
            const body = await readJsonBody(req);
            const result = registerCustomerWithOtpChallenge(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/auth/verify-otp' && req.method === 'POST') {
            if (!checkRateLimit(`otp_verify_${clientIp}`, 20, 60_000)) {
              return sendJson(res, 429, {
                ok: false,
                error: 'تم تجاوز الحد المسموح لمحاولات التحقق. يرجى الانتظار دقيقة.',
              });
            }
            const body = await readJsonBody(req);
            const result = verifyEmailOtpChallenge(state, body);
            saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/auth/resend-otp' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = resendEmailOtpChallenge(state, body.email);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/auth/login' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = authenticateCustomerLogin(state, body);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/staff/create-customer' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = createCustomerByStaffManually(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/staff/archive-customer' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = toggleArchiveCustomerProfile(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/staff/assign-subscription' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = assignCustomerPendingSubscriptionByStaff(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/dependents/add' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = addDependentChild(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/dependents/link-account' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = linkIndependentChildAccount(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/requests/submit' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = submitSubscriptionRequest(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/requests/review' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = reviewAndActivateSubscriptionRequest(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/attendance/checkin' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = recordSportsSessionAttendance(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/attendance/reverse' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = reverseSportsSessionAttendance(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/memberships/operation' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const result = performMembershipLifecycleOperation(state, body);
            if (result.ok) saveServerState(state);
            return sendJson(res, result.ok ? 200 : 400, { ...result, state });
          }

          if (url === '/api/cms/update' && req.method === 'POST') {
            const body = await readJsonBody(req);
            if (body.cmsContent) {
              state.cmsContent = {
                ...state.cmsContent,
                ...body.cmsContent,
                updatedAt: new Date().toISOString(),
              };
            }
            if (body.gymPlans) {
              state.gymPlans = body.gymPlans;
            }
            if (body.sportsPlans) {
              state.sportsPlans = body.sportsPlans;
            }
            saveServerState(state);
            return sendJson(res, 200, { ok: true, state });
          }

          if (url === '/api/contact/submit' && req.method === 'POST') {
            const body = await readJsonBody(req);
            state.contactInquiries.unshift({
              id: `inq_${Date.now()}`,
              fullName: String(body.fullName || '').trim(),
              phone: String(body.phone || '').trim(),
              subject: String(body.subject || 'استفسار عام').trim(),
              message: String(body.message || '').trim(),
              status: 'new',
              createdAt: new Date().toISOString(),
            });
            saveServerState(state);
            return sendJson(res, 200, { ok: true, state });
          }

          return sendJson(res, 404, { ok: false, error: 'Route not found' });
        } catch {
          console.error('LIFEGYM_PREVIEW_REQUEST_FAILED');
          return sendJson(res, 500, {
            ok: false,
            error: 'حدث خطأ غير متوقع في الخادم',
          });
        }
      });
    },
  };
}

