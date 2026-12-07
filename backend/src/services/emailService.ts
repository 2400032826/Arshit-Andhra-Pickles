import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface SendOtpEmailParams {
  toEmail: string;
  otp: string;
}

export type EmailProvider = 'apps_script' | 'smtp';

interface EmailErrorLike {
  status?: unknown;
  code?: unknown;
  name?: unknown;
  command?: unknown;
  responseCode?: unknown;
  message?: unknown;
  cause?: {
    code?: unknown;
  };
}

interface AppsScriptResponseBody {
  success?: unknown;
  ok?: unknown;
  status?: unknown;
  error?: unknown;
  message?: unknown;
  code?: unknown;
}

const REQUEST_TIMEOUT_MS = 10000;
const MAX_REDIRECT_HOPS = 5;

export const resolveEmailProvider = (): EmailProvider => {
  if (env.isProd) {
    return 'apps_script';
  }
  if (env.emailProvider === 'apps_script' || env.emailProvider === 'google_apps_script') {
    return 'apps_script';
  }
  if (env.emailProvider === 'smtp') {
    return 'smtp';
  }
  return env.gmailScript.url ? 'apps_script' : 'smtp';
};

const sanitizeLogMessage = (rawMessage: string, extras: string[] = []): string => {
  let cleaned = rawMessage.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]');
  const sensitiveValues = [env.gmailScript.secret, env.smtp.pass, ...extras].filter(
    (v): v is string => Boolean(v && v.length > 0)
  );
  for (const secret of sensitiveValues) {
    cleaned = cleaned.split(secret).join('[redacted]');
  }
  return cleaned;
};

const logEmailError = (context: string, err: unknown, extras: string[] = []): void => {
  const emailErr = (err && typeof err === 'object' ? err : {}) as EmailErrorLike;
  const derivedCode =
    emailErr.code ??
    emailErr.cause?.code ??
    (emailErr.name === 'AbortError' ? 'ETIMEDOUT' : undefined);

  const rawMsg =
    typeof emailErr.message === 'string' && emailErr.message
      ? emailErr.message
      : err instanceof Error
        ? err.message
        : String(err);

  console.error(context, {
    ...(emailErr.status !== undefined ? { status: emailErr.status } : {}),
    code: derivedCode,
    ...(emailErr.command !== undefined ? { command: emailErr.command } : {}),
    ...(emailErr.responseCode !== undefined ? { responseCode: emailErr.responseCode } : {}),
    message: sanitizeLogMessage(rawMsg, extras),
  });
};

const getSmtpTransporter = () => {
  if (!env.smtp.user || !env.smtp.pass) {
    throw new Error(
      'Local SMTP email service is not configured. Please set SMTP_USER and SMTP_PASS (or configure GMAIL_SCRIPT_URL and GMAIL_SCRIPT_SECRET).'
    );
  }

  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    connectionTimeout: REQUEST_TIMEOUT_MS,
    greetingTimeout: REQUEST_TIMEOUT_MS,
    socketTimeout: REQUEST_TIMEOUT_MS,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
};

const isRedirectStatus = (status: number): boolean =>
  status >= 300 && status < 400;

const parseAppsScriptJson = (rawText: string, status: number): AppsScriptResponseBody => {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw Object.assign(
      new Error(`Google Apps Script returned an empty response (HTTP ${status}).`),
      { status, code: 'APPS_SCRIPT_INVALID_RESPONSE', responseCode: status }
    );
  }

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not a JSON object');
    }
    return parsed as AppsScriptResponseBody;
  } catch {
    throw Object.assign(
      new Error(`Google Apps Script returned a non-JSON response (HTTP ${status}).`),
      { status, code: 'APPS_SCRIPT_INVALID_RESPONSE', responseCode: status }
    );
  }
};

const isConfirmedSuccess = (body: AppsScriptResponseBody): boolean => {
  if (body.success === true || body.ok === true) return true;
  if (typeof body.status === 'string') {
    const normalized = body.status.trim().toLowerCase();
    return normalized === 'ok' || normalized === 'success';
  }
  return false;
};

const sendOtpViaAppsScript = async ({ toEmail, otp }: SendOtpEmailParams): Promise<void> => {
  const scriptUrl = env.gmailScript.url;
  const scriptSecret = env.gmailScript.secret;

  if (!scriptUrl || !scriptSecret) {
    throw new Error(
      'Email service is not configured. Please set GMAIL_SCRIPT_URL and GMAIL_SCRIPT_SECRET on the server.'
    );
  }

  if (!scriptUrl.startsWith('https://')) {
    throw new Error('GMAIL_SCRIPT_URL must use HTTPS.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    // Google Apps Script responds to POST /exec with a 302 redirect to script.googleusercontent.com;
    // follow redirects via GET to retrieve the JSON confirmation, and never treat a redirect alone as success.
    let response = await fetch(scriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret: scriptSecret,
        email: toEmail,
        otp,
      }),
      redirect: 'follow',
      signal: controller.signal,
    });

    let hops = 0;
    while (isRedirectStatus(response.status) && hops < MAX_REDIRECT_HOPS) {
      const location = response.headers?.get('location');
      if (!location) {
        break;
      }
      const nextUrl = new URL(location, scriptUrl).toString();
      if (!nextUrl.startsWith('https://')) {
        throw Object.assign(
          new Error('Google Apps Script redirect target must use HTTPS.'),
          { status: response.status, code: 'APPS_SCRIPT_INSECURE_REDIRECT', responseCode: response.status }
        );
      }
      response = await fetch(nextUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
      });
      hops += 1;
    }

    if (isRedirectStatus(response.status)) {
      throw Object.assign(
        new Error(`Google Apps Script did not resolve redirect to JSON confirmation (HTTP ${response.status}).`),
        { status: response.status, code: 'APPS_SCRIPT_UNRESOLVED_REDIRECT', responseCode: response.status }
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw Object.assign(
        new Error(`Google Apps Script rejected request as unauthorized (HTTP ${response.status}).`),
        { status: response.status, code: 'APPS_SCRIPT_UNAUTHORIZED', responseCode: response.status }
      );
    }

    const rawBody = typeof response.text === 'function' ? await response.text() : '';
    const parsed = parseAppsScriptJson(rawBody, response.status);

    if (!response.ok || !isConfirmedSuccess(parsed)) {
      const rawErrorMsg =
        (typeof parsed.error === 'string' && parsed.error.trim()) ||
        (typeof parsed.message === 'string' && parsed.message.trim()) ||
        response.statusText ||
        `Apps Script email delivery failed (HTTP ${response.status})`;

      const isUnauthorized =
        response.status === 401 ||
        response.status === 403 ||
        /unauthori[sz]ed|forbidden|invalid secret/i.test(rawErrorMsg);

      const errorCode =
        (typeof parsed.code === 'string' && parsed.code.trim()) ||
        (isUnauthorized ? 'APPS_SCRIPT_UNAUTHORIZED' : 'APPS_SCRIPT_SEND_FAILED');

      throw Object.assign(new Error(rawErrorMsg), {
        status: response.status,
        code: errorCode,
        responseCode: response.status,
      });
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw Object.assign(new Error('Google Apps Script request timed out after 10 seconds.'), {
        code: 'ETIMEDOUT',
      });
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
};

const buildSmtpOtpEmailContent = (otp: string) => {
  const logoPath = path.resolve(
    __dirname,
    '../../../frontend/public/images/brand-logo.png'
  );
  const hasLogoFile = fs.existsSync(logoPath);

  const logoBlock = hasLogoFile
    ? `<img src="cid:aap-brand-logo" alt="Sri Arshith Andhra Pickles" style="height:72px;width:auto;border-radius:8px;display:block;margin:0 auto 12px;" />`
    : '';

  const subject = 'Your Sri Arshith Andhra Pickles verification code';

  const textBody = [
    'Namaste from Sri Arshith Andhra Pickles,',
    '',
    `Your 6-digit verification code is: ${otp}`,
    '',
    'Valid for 5 minutes.',
    'Do not share this code with anyone.',
    'If you did not request this, ignore this email.',
    '',
    '---',
    'Sri Arshith Andhra Pickles — Traditional Taste... Forever',
    'WhatsApp & Support: +91 8884479045',
  ].join('\n');

  const htmlBody = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#FFFBF2;font-family:Inter,Arial,sans-serif;color:#2A1A17;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFFBF2;padding:28px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #C9A24B;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:#4A0E17;padding:24px 24px 20px;text-align:center;border-bottom:3px solid #C9A24B;">
                ${logoBlock}
                <h1 style="margin:0;font-family:Georgia,serif;font-size:22px;color:#FFFBF2;letter-spacing:0.3px;">Sri Arshith Andhra Pickles</h1>
                <p style="margin:4px 0 0;font-size:12px;color:#E6CF8F;font-style:italic;">Traditional Taste... Forever</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 28px 24px;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#2A1A17;">Namaste,</p>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#2A1A17;">
                  Use the verification code below to sign in to your Sri Arshith Andhra Pickles account:
                </p>
                <div style="background-color:#F7EEDC;border:1px solid #C9A24B;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px;">
                  <span style="font-family:'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:#6B1220;">${otp}</span>
                </div>
                <p style="margin:0 0 8px;font-size:14px;font-weight:600;color:#6B1220;">Valid for 5 minutes.</p>
                <p style="margin:0 0 8px;font-size:13px;color:#2A1A17;">Do not share this code with anyone.</p>
                <p style="margin:0;font-size:13px;color:#6B5A55;">If you did not request this, ignore this email.</p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#F7EEDC;padding:16px 24px;text-align:center;border-top:1px solid #E6CF8F;font-size:12px;color:#6B5A55;">
                <p style="margin:0 0 4px;font-weight:600;color:#4A0E17;">Sri Arshith Andhra Pickles</p>
                <p style="margin:0;">Order Support &amp; WhatsApp: +91 8884479045</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    subject,
    text: textBody,
    html: htmlBody,
    attachments: hasLogoFile
      ? [
          {
            filename: 'brand-logo.png',
            path: logoPath,
            cid: 'aap-brand-logo',
          },
        ]
      : undefined,
  };
};

const sendOtpViaSmtp = async ({ toEmail, otp }: SendOtpEmailParams): Promise<void> => {
  const transporter = getSmtpTransporter();
  const content = buildSmtpOtpEmailContent(otp);
  await transporter.sendMail({
    from: `"${env.smtp.fromName}" <${env.smtp.user}>`,
    to: toEmail,
    subject: content.subject,
    text: content.text,
    html: content.html,
    attachments: content.attachments,
  });
};

export const emailService = {
  isConfigured(): boolean {
    if (resolveEmailProvider() === 'apps_script') {
      return Boolean(env.gmailScript.url.startsWith('https://') && env.gmailScript.secret);
    }
    return Boolean(env.smtp.user && env.smtp.pass);
  },

  async verifyTransport(): Promise<void> {
    const provider = resolveEmailProvider();
    if (provider === 'apps_script') {
      if (!env.gmailScript.url || !env.gmailScript.secret) {
        logEmailError('Apps Script email verification failed:', {
          code: 'EMAIL_CONFIG_MISSING',
          message: 'GMAIL_SCRIPT_URL and GMAIL_SCRIPT_SECRET must be configured.',
        });
        return;
      }
      if (!env.gmailScript.url.startsWith('https://')) {
        logEmailError('Apps Script email verification failed:', {
          code: 'EMAIL_CONFIG_INVALID',
          message: 'GMAIL_SCRIPT_URL must use HTTPS.',
        });
        return;
      }
      console.log('Email transport ready (Google Apps Script HTTPS)');
      return;
    }

    try {
      const transporter = getSmtpTransporter();
      await transporter.verify();
      console.log('SMTP ready');
    } catch (err) {
      logEmailError('SMTP verification failed:', err);
    }
  },

  async verifySmtp(): Promise<void> {
    await this.verifyTransport();
  },

  async sendOtpEmail({ toEmail, otp }: SendOtpEmailParams): Promise<void> {
    const provider = resolveEmailProvider();
    try {
      if (provider === 'apps_script') {
        await sendOtpViaAppsScript({ toEmail, otp });
      } else {
        await sendOtpViaSmtp({ toEmail, otp });
      }
    } catch (err) {
      logEmailError('OTP email send failed:', err, [toEmail, otp]);
      throw err;
    }
  },

  async sendContactNotificationEmail(params: {
    toEmail: string;
    name: string;
    mobile: string;
    email: string;
    message: string;
  }): Promise<void> {
    if (!params.toEmail || !env.smtp.user || !env.smtp.pass) return;
    try {
      const transporter = getSmtpTransporter();
      const text = [
        'New Contact Enquiry — Sri Arshith Andhra Pickles',
        '',
        `Name: ${params.name}`,
        `Mobile: ${params.mobile}`,
        `Email: ${params.email}`,
        '',
        'Message:',
        params.message,
      ].join('\n');

      await transporter.sendMail({
        from: `"${env.smtp.fromName}" <${env.smtp.user}>`,
        to: params.toEmail,
        replyTo: params.email,
        subject: `New Enquiry from ${params.name} — Sri Arshith Andhra Pickles`,
        text,
      });
    } catch (err) {
      logEmailError('Contact notification email send failed:', err, [params.toEmail, params.email]);
      throw err;
    }
  },
};
