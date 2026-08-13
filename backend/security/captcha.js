import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'hostel_registry_secret_key_2026';
const TURNSTILE_SECRET_KEY = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
const TURNSTILE_SITE_KEY = String(process.env.TURNSTILE_SITE_KEY || process.env.VITE_TURNSTILE_SITE_KEY || '').trim();

export function getCaptchaConfig() {
  if (TURNSTILE_SECRET_KEY && TURNSTILE_SITE_KEY) {
    return {
      provider: 'turnstile',
      siteKey: TURNSTILE_SITE_KEY,
      required: true,
    };
  }

  return {
    provider: 'challenge',
    siteKey: null,
    required: true,
  };
}

export function createCaptchaChallenge() {
  const left = Math.floor(Math.random() * 9) + 1;
  const right = Math.floor(Math.random() * 9) + 1;
  const answer = left + right;

  const captchaToken = jwt.sign(
    { type: 'login_captcha', answer },
    JWT_SECRET,
    { expiresIn: '5m' }
  );

  return {
    captchaToken,
    question: `${left} + ${right}`,
  };
}

function verifyChallengeCaptcha(captchaToken, captchaAnswer) {
  if (!captchaToken || captchaAnswer === undefined || captchaAnswer === null || String(captchaAnswer).trim() === '') {
    return false;
  }

  try {
    const decoded = jwt.verify(captchaToken, JWT_SECRET);
    if (decoded?.type !== 'login_captcha') return false;
    return Number.parseInt(String(captchaAnswer).trim(), 10) === decoded.answer;
  } catch {
    return false;
  }
}

async function verifyTurnstileToken(token, remoteIp) {
  if (!TURNSTILE_SECRET_KEY || !token) return false;

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: remoteIp || undefined,
      }),
    });

    if (!response.ok) return false;
    const data = await response.json();
    return Boolean(data.success);
  } catch (err) {
    console.error('Turnstile verification error:', err);
    return false;
  }
}

export async function verifyLoginCaptcha(req, getClientIp) {
  const config = getCaptchaConfig();
  const captchaToken = String(req.body?.captchaToken || '').trim();
  const captchaAnswer = req.body?.captchaAnswer;

  if (config.provider === 'turnstile') {
    if (!captchaToken) {
      return { ok: false, error: 'Complete the CAPTCHA verification before signing in.' };
    }

    const valid = await verifyTurnstileToken(captchaToken, getClientIp(req));
    if (!valid) {
      return { ok: false, error: 'CAPTCHA verification failed. Please try again.' };
    }

    return { ok: true };
  }

  if (!captchaToken || captchaAnswer === undefined || String(captchaAnswer).trim() === '') {
    return { ok: false, error: 'Complete the security challenge before signing in.' };
  }

  if (!verifyChallengeCaptcha(captchaToken, captchaAnswer)) {
    return { ok: false, error: 'Incorrect security challenge. Please try again.' };
  }

  return { ok: true };
}
