import React, { useEffect, useRef, useState } from 'react';
import { Mail, ShieldCheck, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '../ui/Button';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { getErrorMessage } from '../../lib/api';

interface OtpLoginCardProps {
  title?: string;
  subtitle?: string;
  onSuccess?: () => void;
}

export const OtpLoginCard: React.FC<OtpLoginCardProps> = ({
  title = 'Sign in with Email OTP',
  subtitle = 'No password or sign-up needed. Enter your email to receive a 6-digit verification code.',
  onSuccess,
}) => {
  const { requestOtp, verifyOtp } = useCustomerAuth();

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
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

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await requestOtp(cleaned);
      setEmail(cleaned);
      setStep('otp');
      setDigits(['', '', '', '', '', '']);
      setCooldown(res.cooldownSeconds || 60);
      setInfoMsg(res.message || 'Verification code sent! Check your inbox (valid for 5 minutes).');
      setTimeout(() => inputRefs.current[0]?.focus(), 80);
    } catch (err) {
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
      await verifyOtp(email, code);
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
    <div className="rounded-card bg-cream-100/70 border border-gold-500/35 p-6 sm:p-8 shadow-warm space-y-5">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-maroon-700">
          <ShieldCheck className="w-4 h-4 text-leaf-700" />
          Email Verification
        </div>
        <h2 className="font-heading text-2xl font-bold text-maroon-700">{title}</h2>
        <p className="text-sm text-ink-600">{subtitle}</p>
      </div>

      {step === 'email' ? (
        <form onSubmit={handleSendOtp} className="space-y-4">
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
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 pl-10 pr-4 py-3 text-sm text-ink-900 focus:border-maroon-700 focus:outline-none"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3 text-xs font-medium text-nonveg-600"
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
          <div className="flex items-center justify-between gap-2 text-xs bg-cream-50 rounded-btn px-3.5 py-2.5 border border-maroon-700/15">
            <span>
              Code sent to <strong className="text-maroon-700">{email}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className="inline-flex items-center gap-1 text-maroon-700 font-semibold hover:underline shrink-0"
            >
              <ArrowLeft className="w-3 h-3" /> Change email
            </button>
          </div>

          {infoMsg && (
            <div className="rounded-btn bg-leaf-700/10 border border-leaf-700/30 p-3 text-xs font-medium text-leaf-700">
              {infoMsg}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-2">
              Enter 6-Digit Verification Code
            </label>
            <div className="grid grid-cols-6 gap-2 sm:gap-3">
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
                  className="h-12 sm:h-14 text-center text-lg sm:text-xl font-bold rounded-btn border-2 border-maroon-700/25 bg-cream-50 text-maroon-700 focus:border-maroon-700 focus:outline-none"
                />
              ))}
            </div>
            <p className="text-[11px] text-ink-600 mt-2">
              Valid for 5 minutes. Do not share this code with anyone.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3 text-xs font-medium text-nonveg-600"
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:underline disabled:opacity-50"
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
