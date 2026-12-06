import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface SendOtpEmailParams {
  toEmail: string;
  otp: string;
}

interface SmtpErrorLike {
  code?: unknown;
  command?: unknown;
  responseCode?: unknown;
  message?: unknown;
}

const logSmtpError = (context: string, err: unknown): void => {
  const smtpErr = (err && typeof err === 'object' ? err : {}) as SmtpErrorLike;
  console.error(context, {
    code: smtpErr.code,
    command: smtpErr.command,
    responseCode: smtpErr.responseCode,
    message: smtpErr.message || (err instanceof Error ? err.message : String(err)),
  });
};

const getTransporter = () => {
  if (!env.smtp.user || !env.smtp.pass) {
    throw new Error(
      'Email service is not configured. Please set SMTP_USER and SMTP_PASS (Gmail App Password) on the server.'
    );
  }

  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
};

export const emailService = {
  async verifySmtp(): Promise<void> {
    try {
      const transporter = getTransporter();
      await transporter.verify();
      console.log('SMTP ready');
    } catch (err) {
      logSmtpError('SMTP verification failed:', err);
    }
  },

  async sendOtpEmail({ toEmail, otp }: SendOtpEmailParams): Promise<void> {
    try {
      const transporter = getTransporter();
    const logoPath = path.resolve(
      __dirname,
      '../../../frontend/public/images/brand-logo.png'
    );
    const hasLogoFile = fs.existsSync(logoPath);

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

    const logoBlock = hasLogoFile
      ? `<img src="cid:aap-brand-logo" alt="Arshit Andhra Pickles" style="height:72px;width:auto;border-radius:8px;display:block;margin:0 auto 12px;" />`
      : '';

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

      await transporter.sendMail({
        from: `"${env.smtp.fromName}" <${env.smtp.user}>`,
        to: toEmail,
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
          : [],
      });
    } catch (err) {
      logSmtpError('OTP email send failed:', err);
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
    if (!env.smtp.user || !env.smtp.pass || !params.toEmail) return;
    const transporter = getTransporter();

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

    await transporter.sendMail({
      from: `"${env.smtp.fromName}" <${env.smtp.user}>`,
      to: params.toEmail,
      replyTo: params.email,
      subject: `New Enquiry from ${params.name} — Arshit Andhra Pickles`,
      text,
    });
  },
};
