import React, { useEffect, useRef, useState } from 'react';
import { Mail, ShieldCheck, RefreshCw, ArrowLeft, User, Phone } from 'lucide-react';
import { Button } from '../ui/Button';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { getErrorMessage, getFieldErrors } from '../../lib/api';
import { normalizeIndianMobile } from '../../lib/utils';

interface OtpLoginCardProps {
  title?: string;
  subtitle?: string;
  onSuccess?: () => void;
}

interface FieldErrors {
  name?: string;
  mobile?: string;
  email?: string;
}

export const OtpLoginCard: React.FC<OtpLoginCardProps> = ({
  title = 'Sign In or Register with Email OTP',
  subtitle = 'Enter your name, 10-digit mobile number, and email address. We will send a 6-digit OTP to verify your account and keep you signed in for 24 hours.',
  onSuccess,
}) => {
  const { requestOtp, verifyOtp } = useCustomerAuth();

  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const validateDetails = (): {
    cleanName: string;
    cleanMobile: string;
    cleanEmail: string;
  } | null => {
    const cleanName = name.trim();
    const cleanMobile = normalizeIndianMobile(mobile);
    const cleanEmail = email.trim().toLowerCase();
    const nextErrors: FieldErrors = {};

    if (cleanName.length < 2 || cleanName.length > 100) {
      nextErrors.name = 'Enter your full name (minimum 2 characters).';
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      nextErrors.mobile = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return null;
    }

    return { cleanName, cleanMobile, cleanEmail };
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const validated = validateDetails();
    if (!validated) return;

    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await requestOtp({
        name: validated.cleanName,
        mobile: validated.cleanMobile,
        email: validated.cleanEmail,
      });
      setName(validated.cleanName);
      setMobile(validated.cleanMobile);
      setEmail(validated.cleanEmail);
      setStep('otp');
      setDigits(['', '', '', '', '', '']);
      setCooldown(res.cooldownSeconds || 60);
      setInfoMsg(res.message || 'Verification code sent! Check your inbox (valid for 5 minutes).');
      setTimeout(() => inputRefs.current[0]?.focus(), 80);
    } catch (err) {
      const serverFields = getFieldErrors(err);
      if (serverFields.length > 0) {
        const mapped: FieldErrors = {};
        for (const f of serverFields) {
          if (f.field === 'name' || f.field === 'mobile' || f.field === 'email') {
            mapped[f.field] = f.message;
          }
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }));
      }
      setErrorMsg(getErrorMessage(err, 'Unable to send verification code. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const submitOtp = async (code: string) => {
    if (code.length !== 6 || loading) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await verifyOtp({
        email,
        otp: code,
        name: name.trim() || undefined,
        mobile: normalizeIndianMobile(mobile) || undefined,
      });
      onSuccess?.();
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Invalid or expired verification code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (idx: number, rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      return;
    }

    // Handle multi-digit paste or OS autofill into single input
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((ch, i) => {
        next[i] = ch;
      });
      setDigits(next);
      const focusIdx = Math.min(5, chars.length);
      inputRefs.current[focusIdx]?.focus();
      if (chars.length === 6) {
        void submitOtp(next.join(''));
      }
      return;
    }

    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
    const joined = next.join('');
    if (joined.length === 6 && !next.includes('')) {
      void submitOtp(joined);
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((ch, i) => {
      next[i] = ch;
    });
    setDigits(next);
    const focusIdx = Math.min(5, pasted.length - 1);
    inputRefs.current[focusIdx]?.focus();
    if (pasted.length === 6) {
      void submitOtp(pasted);
    }
  };

  return (
    <div className="rounded-card bg-cream-100/70 border border-gold-500/35 p-4 sm:p-8 shadow-warm space-y-5 w-full max-w-full overflow-hidden">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-maroon-700">
          <ShieldCheck className="w-4 h-4 text-leaf-700 shrink-0" />
          Customer Sign In &amp; Verification
        </div>
        <h2 className="font-heading text-xl sm:text-2xl font-bold text-maroon-700">{title}</h2>
        <p className="text-sm text-ink-600 leading-relaxed">{subtitle}</p>
      </div>

      {step === 'details' ? (
        <form onSubmit={handleSendOtp} className="space-y-4" noValidate>
          <div>
            <label htmlFor="otp-name" className="block text-sm font-medium text-ink-900 mb-1.5">
              Full Name *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-ink-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="otp-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                }}
                placeholder="e.g. Kiran Kumar"
                className="w-full min-h-[46px] rounded-btn border border-maroon-700/20 bg-cream-50 pl-10 pr-4 py-2.5 text-base sm:text-sm text-ink-900 focus:border-maroon-700 focus:outline-none"
              />
            </div>
            {fieldErrors.name && (
              <p className="text-xs text-nonveg-600 mt-1">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="otp-mobile" className="block text-sm font-medium text-ink-900 mb-1.5">
              10-Digit Mobile Number *
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-ink-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="otp-mobile"
                type="tel"
                inputMode="numeric"
                required
                autoComplete="tel"
                maxLength={14}
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  if (fieldErrors.mobile) setFieldErrors((p) => ({ ...p, mobile: undefined }));
                }}
                placeholder="e.g. 9876543210"
                className="w-full min-h-[46px] rounded-btn border border-maroon-700/20 bg-cream-50 pl-10 pr-4 py-2.5 text-base sm:text-sm text-ink-900 focus:border-maroon-700 focus:outline-none"
              />
            </div>
            {fieldErrors.mobile && (
              <p className="text-xs text-nonveg-600 mt-1">{fieldErrors.mobile}</p>
            )}
          </div>

          <div>
            <label htmlFor="otp-email" className="block text-sm font-medium text-ink-900 mb-1.5">
              Email Address *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="otp-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
                placeholder="you@example.com"
                className="w-full min-h-[46px] rounded-btn border border-maroon-700/20 bg-cream-50 pl-10 pr-4 py-2.5 text-base sm:text-sm text-ink-900 focus:border-maroon-700 focus:outline-none"
              />
            </div>
            {fieldErrors.email && (
              <p className="text-xs text-nonveg-600 mt-1">{fieldErrors.email}</p>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3 text-xs sm:text-sm font-medium text-nonveg-600"
            >
              {errorMsg}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
            Send 6-Digit OTP
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-cream-50 rounded-btn px-3.5 py-2.5 border border-maroon-700/15">
            <div className="min-w-0">
              <p className="text-ink-600">
                Code sent to <strong className="text-maroon-700 break-all">{email}</strong>
              </p>
              <p className="text-[11px] text-ink-600 truncate">
                {name} • +91 {mobile}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep('details');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className="inline-flex items-center gap-1 text-maroon-700 font-semibold hover:underline shrink-0 py-1 min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Change details
            </button>
          </div>

          {infoMsg && (
            <div className="rounded-btn bg-leaf-700/10 border border-leaf-700/30 p-3 text-xs sm:text-sm font-medium text-leaf-700">
              {infoMsg}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-2">
              Enter 6-Digit Verification Code
            </label>
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  aria-label={`OTP digit ${idx + 1}`}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  onPaste={handlePaste}
                  className="w-full min-w-0 h-11 sm:h-14 text-center text-base sm:text-xl font-bold rounded-btn border-2 border-maroon-700/25 bg-cream-50 text-maroon-700 focus:border-maroon-700 focus:outline-none"
                />
              ))}
            </div>
            <p className="text-[11px] text-ink-600 mt-2">
              Valid for 5 minutes. Session stays signed in securely for 24 hours.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3 text-xs sm:text-sm font-medium text-nonveg-600"
            >
              {errorMsg}
            </div>
          )}

          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={loading}
            disabled={digits.join('').length !== 6}
            onClick={() => void submitOtp(digits.join(''))}
          >
            Verify &amp; Continue
          </Button>

          <div className="text-center pt-1">
            {cooldown > 0 ? (
              <span className="text-xs text-ink-600">
                Resend code available in <strong>{cooldown}s</strong>
              </span>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSendOtp()}
                className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold text-maroon-700 hover:underline disabled:opacity-50 min-h-[44px] px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Resend Verification Code
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
