'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useWhitman } from '../../context/WhitmanContext';
import { WillmanLogo } from '../../components/WillmanLogo';
import { UserRole } from '../../types';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login, currentUser } = useWhitman();
  const [selectedRole, setSelectedRole] = useState<UserRole>('ALUMNO');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Mostrar motivo si la sesión se cerró por inactividad o ingreso simultáneo
  useEffect(() => {
    try {
      const reason = sessionStorage.getItem('whitman_logout_reason');
      if (reason) {
        setErrorMsg(reason);
        sessionStorage.removeItem('whitman_logout_reason');
      }
    } catch {}
  }, []);

  // Si ya hay sesión activa (ej. al presionar Atrás en el navegador), ir directo al panel
  useEffect(() => {
    if (currentUser && !loading && !successMsg) {
      router.replace('/dashboard');
    }
  }, [currentUser, loading, successMsg, router]);

  const handleLogin = async (idToUse?: string) => {
    const finalId = (idToUse || identifier).trim();
    if (!finalId) {
      setErrorMsg('Por favor ingresa tu número de DNI o código.');
      return;
    }

    if (selectedRole !== 'PADRE' && !password.trim()) {
      setErrorMsg(
        selectedRole === 'ALUMNO'
          ? 'Por favor ingresa tu contraseña (tu contraseña inicial es tu número de DNI).'
          : 'Por favor ingresa tu contraseña de docente.'
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const res = await login(finalId, selectedRole, password);

    if (res.success) {
      setSuccessMsg(res.message);
      setTimeout(() => {
        router.replace('/dashboard');
      }, 600);
    } else {
      setErrorMsg(res.message);
      setLoading(false);
    }
  };

  if (currentUser && !loading && !successMsg) {
    return null;
  }

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setPassword('');
    setErrorMsg(null);
  };

  return (
    <div className="min-h-[80vh] flex flex-col justify-center max-w-md mx-auto px-4 py-6 space-y-6">
      {/* Logo */}
      <div className="flex justify-center">
        <Link href="/" className="inline-flex">
          <WillmanLogo variant="horizontal" theme="light" size="md" />
        </Link>
      </div>

      {/* Tarjeta de ingreso */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
        {/* Selector de rol */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { role: 'ALUMNO', label: 'Alumno' },
              { role: 'PADRE', label: 'Familia' },
              { role: 'DOCENTE', label: 'Docente' },
            ] as const
          ).map(({ role, label }) => (
            <button
              key={role}
              type="button"
              onClick={() => handleRoleChange(role)}
              className={`min-h-11 py-2.5 px-2 rounded-lg text-sm font-bold transition ${
                selectedRole === role
                  ? 'bg-white text-burgundy-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Mensajes */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Formulario */}
        <div className="space-y-4">
          <div>
            <label
              htmlFor="login-identifier"
              className="block text-sm font-bold text-slate-800 mb-1.5"
            >
              {selectedRole === 'ALUMNO'
                ? 'DNI o código'
                : selectedRole === 'PADRE'
                ? 'DNI del alumno'
                : 'DNI'}
            </label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              placeholder={
                selectedRole === 'ALUMNO'
                  ? 'Ingresa tu DNI o código'
                  : selectedRole === 'PADRE'
                  ? 'Ingresa el DNI del alumno'
                  : 'Ingresa tu DNI'
              }
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              className="w-full px-4 py-3.5 rounded-xl border border-slate-300 focus:border-burgundy-900 focus:ring-2 focus:ring-burgundy-100 text-slate-900 font-mono font-bold text-base outline-none transition"
            />
            {selectedRole === 'PADRE' && (
              <p className="text-xs text-slate-500 mt-1.5">
                Solo ingresa el DNI de tu hijo(a), sin contraseña.
              </p>
            )}
          </div>

          {selectedRole !== 'PADRE' && (
            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-bold text-slate-800 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={
                    selectedRole === 'ALUMNO'
                      ? 'Tu contraseña (inicial: tu DNI)'
                      : 'Ingresa tu contraseña'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                  className="w-full pl-4 pr-12 py-3.5 rounded-xl border border-slate-300 focus:border-burgundy-900 focus:ring-2 focus:ring-burgundy-100 text-slate-900 font-mono font-bold text-base outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-1 min-w-11 flex items-center justify-center text-slate-500 hover:text-slate-800 transition"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleLogin()}
            disabled={loading}
            className="w-full min-h-12 bg-burgundy-900 hover:bg-burgundy-800 active:scale-[0.99] text-white font-bold py-3.5 px-4 rounded-xl transition flex items-center justify-center text-base disabled:opacity-50"
          >
            {loading ? 'Ingresando...' : 'Ingresar'}
          </button>
        </div>
      </div>

      {/* Enlace discreto al inicio */}
      <div className="text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-burgundy-900 transition py-2 px-3"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al inicio</span>
        </Link>
      </div>
    </div>
  );
}
