import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock } from 'lucide-react';
import {
  api,
  clearAdminFallbackToken,
  getErrorMessage,
  setAdminFallbackToken,
} from '../lib/api';
import { Button } from '../components/ui/Button';
import { useToast } from '../context/ToastContext';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid admin email'),
  password: z.string().min(6, 'Enter your password'),
});

type LoginForm = z.infer<typeof loginSchema>;

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    setLoading(true);
    setErrorMsg('');
    clearAdminFallbackToken();
    try {
      const { data } = await api.post<{ token?: string }>('/admin/login', values);

      // Prefer httpOnly cookie; if blocked cross-site by browser, fall back to session Bearer token
      try {
        await api.get('/admin/me');
      } catch {
        if (data?.token) {
          setAdminFallbackToken(data.token);
          await api.get('/admin/me');
        }
      }

      showToast('Signed in to Admin Panel', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      clearAdminFallbackToken();
      setErrorMsg(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md rounded-card bg-white border border-gold-500/35 shadow-warm-lg p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-3">
          <img
            src="/images/brand-logo.jpg"
            alt="Sri Arshith Andhra Pickles Logo"
            className="h-20 w-auto mx-auto object-contain rounded-md"
          />
          <h1 className="font-heading text-2xl font-bold text-maroon-700">
            Admin Portal Login
          </h1>
          <p className="text-xs text-ink-600">
            Authorized store administrators only. Accounts lock temporarily after repeated failed attempts.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              Admin Email
            </label>
            <input
              type="email"
              autoComplete="email"
              {...register('email')}
              placeholder="admin@sriarshithpickles.com"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
            />
            {errors.email && (
              <p className="text-xs text-nonveg-600 mt-1">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              Password
            </label>
            <input
              type="password"
              autoComplete="current-password"
              {...register('password')}
              placeholder="••••••••"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
            />
            {errors.password && (
              <p className="text-xs text-nonveg-600 mt-1">{errors.password.message}</p>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/25 p-3 text-xs font-medium text-nonveg-600"
            >
              {errorMsg}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
            <Lock className="w-4 h-4" />
            Sign In to Dashboard
          </Button>
        </form>
      </div>
    </div>
  );
};
