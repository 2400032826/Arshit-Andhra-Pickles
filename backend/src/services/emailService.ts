import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface SendOtpEmailParams {
  toEmail: string;
  otp: string;
}

export type EmailProvider = 'resend' | 'smtp';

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

interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: Array<{
    filename: string;
    path: string;
    cid: string;
  }>;
}

const REQUEST_TIMEOUT_MS = 10000;

export const resolveEmailProvider = (): EmailProvider => {
  if (env.isProd) {
    return 'resend';
  }
  if (env.emailProvider === 'resend') {
    return 'resend';
  }
  if (env.emailProvider === 'smtp') {
    return 'smtp';
  }
  return env.resend.apiKey ? 'resend' : 'smtp';
};

const formatSender = (fromName: string, fromEmail: string): string => {
  if (fromEmail.includes('<') && fromEmail.includes('>')) {
    return fromEmail;
  }
  return `"${fromName}" <${fromEmail}>`;
};

const logEmailError = (context: string, err: unknown): void => {
  const emailErr = (err && typeof err === 'object' ? err : {}) as EmailErrorLike;
  const derivedCode =
    emailErr.code ??
    emailErr.cause?.code ??
    (emailErr.name === 'AbortError' ? 'ETIMEDOUT' : undefined);

  console.error(context, {
    ...(emailErr.status !== undefined ? { status: emailErr.status } : {}),
    code: derivedCode,
    ...(emailErr.command !== undefined ? { command: emailErr.command } : {}),
    ...(emailErr.responseCode !== undefined ? { responseCode: emailErr.responseCode } : {}),
    message: emailErr.message || (err instanceof Error ? err.message : String(err)),
  });
};

const getSmtpTransporter = () => {
  if (!env.smtp.user || !env.smtp.pass) {
    throw new Error(
      'Local SMTP email service is not configured. Please set SMTP_USER and SMTP_PASS (or configure RESEND_API_KEY and RESEND_FROM_EMAIL).'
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

const sendViaResend = async (payload: MailPayload): Promise<void> => {
  if (!env.resend.apiKey || !env.resend.fromEmail) {
    throw new Error(
      'Email service is not configured. Please set RESEND_API_KEY and RESEND_FROM_EMAIL on the server.'
    );
  }

  if (!env.resend.apiUrl.startsWith('https://')) {
    throw new Error('RESEND_API_URL must use HTTPS.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(env.resend.apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resend.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: formatSender(env.resend.fromName, env.resend.fromEmail),
        to: [payload.to],
        subject: payload.subject,
        text: payload.text,
        ...(payload.html ? { html: payload.html } : {}),
        ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let apiErrorName = 'RESEND_API_ERROR';
      let apiErrorMessage = response.statusText || `HTTP ${response.status}`;

      try {
        const errorJson = (await response.json()) as {
          name?: unknown;
          message?: unknown;
        };
        if (typeof errorJson?.name === 'string' && errorJson.name.trim()) {
          apiErrorName = errorJson.name.trim();
        }
        if (typeof errorJson?.message === 'string' && errorJson.message.trim()) {
          apiErrorMessage = errorJson.message.trim();
        }
      } catch {
        // Ignore non-JSON error body; status & statusText are preserved safely
      }

      throw Object.assign(new Error(apiErrorMessage), {
        status: response.status,
        code: apiErrorName,
        responseCode: response.status,
      });
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw Object.assign(new Error('Resend API request timed out after 10 seconds.'), {
        code: 'ETIMEDOUT',
      });
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
};

const sendViaSmtp = async (payload: MailPayload): Promise<void> => {
  const transporter = getSmtpTransporter();
  await transporter.sendMail({
    from: formatSender(env.smtp.fromName, env.smtp.user),
    to: payload.to,
    ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
    subject: payload.subject,
    text: payload.text,
    ...(payload.html ? { html: payload.html } : {}),
    ...(payload.attachments ? { attachments: payload.attachments } : {}),
  });
};

const dispatchMail = async (payload: MailPayload, errorContext: string): Promise<void> => {
  const provider = resolveEmailProvider();
  try {
    if (provider === 'resend') {
      await sendViaResend(payload);
    } else {
      await sendViaSmtp(payload);
    }
  } catch (err) {
    logEmailError(errorContext, err);
    throw err;
  }
};

const buildOtpEmailContent = (otp: string, provider: EmailProvider) => {
  const logoPath = path.resolve(
    __dirname,
    '../../../frontend/public/images/brand-logo.png'
  );
  const hasLogoFile = provider === 'smtp' && fs.existsSync(logoPath);
  const hostedLogoUrl =
    provider === 'resend' && env.clientUrl.startsWith('https://')
      ? `${env.clientUrl}/images/brand-logo-sm.png`
      : '';

  const logoBlock = hasLogoFile
    ? `<img src="cid:aap-brand-logo" alt="Arshit Andhra Pickles" style="height:72px;width:auto;border-radius:8px;display:block;margin:0 auto 12px;" />`
    : hostedLogoUrl
      ? `<img src="${hostedLogoUrl}" alt="Arshit Andhra Pickles" style="height:72px;width:auto;border-radius:8px;display:block;margin:0 auto 12px;" />`
      : '';

  const subject = 'Your Arshit Andhra Pickles verification code';

  const textBody = [
    'Namaste from Arshit Andhra Pickles,',
    '',
    `Your 6-digit verification code is: ${otp}`,
    '',
    'Valid for 5 minutes.',
    'Do not share this code with anyone.',
    'If you did not request this, ignore this email.',
    '',
    '---',
    'Arshit Andhra Pickles — Traditional Taste... Forever',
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
                <h1 style="margin:0;font-family:Georgia,serif;font-size:22px;color:#FFFBF2;letter-spacing:0.3px;">Arshit Andhra Pickles</h1>
                <p style="margin:4px 0 0;font-size:12px;color:#E6CF8F;font-style:italic;">Traditional Taste... Forever</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 28px 24px;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#2A1A17;">Namaste,</p>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#2A1A17;">
                  Use the verification code below to sign in to your Arshit Andhra Pickles account:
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
                <p style="margin:0 0 4px;font-weight:600;color:#4A0E17;">Arshit Andhra Pickles</p>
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

export const emailService = {
  isConfigured(): boolean {
    if (resolveEmailProvider() === 'resend') {
      return Boolean(env.resend.apiKey && env.resend.fromEmail);
    }
    return Boolean(env.smtp.user && env.smtp.pass);
  },

  async verifyTransport(): Promise<void> {
    const provider = resolveEmailProvider();
    if (provider === 'resend') {
      if (!env.resend.apiKey || !env.resend.fromEmail) {
        logEmailError('Resend email verification failed:', {
          code: 'EMAIL_CONFIG_MISSING',
          message: 'RESEND_API_KEY and RESEND_FROM_EMAIL must be configured.',
        });
        return;
      }
      console.log('Email transport ready (Resend HTTPS API)');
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
    const content = buildOtpEmailContent(otp, provider);
    await dispatchMail(
      {
        to: toEmail,
        subject: content.subject,
        text: content.text,
        html: content.html,
        attachments: content.attachments,
      },
      'OTP email send failed:'
    );
  },

  async sendContactNotificationEmail(params: {
    toEmail: string;
    name: string;
    mobile: string;
    email: string;
    message: string;
  }): Promise<void> {
    if (!params.toEmail || !this.isConfigured()) return;

    const text = [
      'New Contact Enquiry — Arshit Andhra Pickles',
      '',
      `Name: ${params.name}`,
      `Mobile: ${params.mobile}`,
      `Email: ${params.email}`,
      '',
      'Message:',
      params.message,
    ].join('\n');

    await dispatchMail(
      {
        to: params.toEmail,
        replyTo: params.email,
        subject: `New Enquiry from ${params.name} — Arshit Andhra Pickles`,
        text,
      },
      'Contact notification email send failed:'
    );
  },
};
