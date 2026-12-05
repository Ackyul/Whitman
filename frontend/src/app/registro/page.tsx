'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useWhitman } from '../../context/WhitmanContext';
import { WillmanEmblemSvg } from '../../components/WillmanLogo';
import {
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  QrCode,
} from 'lucide-react';
import { UserRole } from '../../types';

export default function RegistroPage() {
  const router = useRouter();
  const { registerNewStudent, login } = useWhitman();

  const [selectedRole, setSelectedRole] = useState<UserRole>('ALUMNO');

  const [formData, setFormData] = useState({
    name: '',
    dni: '',
    level: 'SECUNDARIA',
    gradeOrClass: '5to Secundaria - Alfa',
    phone: '',
    password: '',
    parentName: '',
    parentDni: '',
    parentPhone: '',
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registeredUser, setRegisteredUser] = useState<any | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.dni.trim()) {
      setErrorMsg('El nombre completo y DNI son obligatorios.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    const payload = {
      ...formData,
      role: selectedRole,
    };

    const res = await registerNewStudent(payload);

    if (res.success && res.user) {
      setRegisteredUser(res.user);
    } else {
      setErrorMsg(res.message);
    }
    setLoading(false);
  };

  const handleLoginImmediately = async () => {
    if (!registeredUser) return;
    await login(registeredUser.dni, registeredUser.role);
    router.push(registeredUser.role === 'DOCENTE' ? '/gestion' : '/asistencia');
  };

  const inputClass =
    'w-full px-3.5 py-3 rounded-xl border border-slate-300 text-slate-900 text-base sm:text-sm focus:outline-none focus:border-burgundy-900 focus:ring-2 focus:ring-burgundy-100 bg-white transition';

  return (
    <div className="max-w-xl mx-auto py-4 sm:py-8 space-y-4">
      {registeredUser ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              Cuenta creada
            </h1>
            <p className="text-sm text-slate-600">
              Ya puedes ingresar con tu DNI.
            </p>
          </div>

          {/* Carnet Virtual */}
          <div className="bg-burgundy-950 text-white rounded-2xl p-5 border border-lionGold-500/50 text-left max-w-md mx-auto space-y-3">
            <div className="flex items-center justify-between border-b border-burgundy-800 pb-3">
              <div className="flex items-center gap-2">
                <WillmanEmblemSvg theme="dark" className="w-7 h-7 shrink-0" />
                <span className="font-black tracking-wider text-sm uppercase">
                  WILLMAN
                </span>
              </div>
              <span className="text-xs font-mono bg-lionGold-500 text-burgundy-950 px-2.5 py-0.5 rounded-lg font-bold">
                {registeredUser.studentCode || registeredUser.role}
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-burgundy-200">
                {registeredUser.role === 'DOCENTE'
                  ? 'Docente'
                  : registeredUser.role === 'PADRE'
                  ? 'Apoderado'
                  : 'Alumno'}
              </p>
              <h2 className="text-base font-bold text-white">{registeredUser.name}</h2>
              <p className="text-sm text-lionGold-300 font-mono font-bold">
                DNI: {registeredUser.dni}
              </p>
              {registeredUser.gradeOrClass && (
                <p className="text-xs text-burgundy-200">{registeredUser.gradeOrClass}</p>
              )}
            </div>

            {registeredUser.parentDni && (
              <div className="pt-3 border-t border-burgundy-800 flex items-center justify-between text-xs text-burgundy-200">
                <div>
                  <span>Apoderado</span>
                  <p className="font-bold text-white font-mono">DNI: {registeredUser.parentDni}</p>
                </div>
                <QrCode className="w-7 h-7 text-lionGold-400" />
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={handleLoginImmediately}
              className="w-full sm:w-auto min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-5 py-3 rounded-xl text-sm transition flex items-center justify-center gap-2"
            >
              <span>Ingresar ahora</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              href="/login"
              className="w-full sm:w-auto min-h-11 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-5 py-3 rounded-xl text-sm transition flex items-center justify-center"
            >
              Ir al inicio de sesión
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              Crear cuenta
            </h1>
            <Link
              href="/login"
              className="text-sm font-bold text-burgundy-900 hover:underline py-1"
            >
              Iniciar sesión
            </Link>
          </div>

          {/* Selector de rol */}
          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
            {(
              [
                { role: 'ALUMNO', label: 'Alumno' },
                { role: 'PADRE', label: 'Padre' },
                { role: 'DOCENTE', label: 'Docente' },
              ] as const
            ).map(({ role, label }) => (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRole(role)}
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

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Nombres y apellidos *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Juan Pérez López"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  DNI *
                </label>
                <input
                  type="text"
                  required
                  maxLength={8}
                  placeholder="8 dígitos"
                  value={formData.dni}
                  onChange={(e) => setFormData({ ...formData, dni: e.target.value })}
                  className={`${inputClass} font-mono font-bold`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  Celular (opcional)
                </label>
                <input
                  type="tel"
                  placeholder="999 999 999"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            {selectedRole !== 'PADRE' && (
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  Contraseña (opcional)
                </label>
                <input
                  type="password"
                  placeholder="Si queda vacío, será tu DNI"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className={inputClass}
                />
              </div>
            )}

            {selectedRole === 'ALUMNO' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    Nivel *
                  </label>
                  <select
                    value={formData.level}
                    onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                    className={inputClass}
                  >
                    <option value="PRIMARIA">Primaria</option>
                    <option value="SECUNDARIA">Secundaria</option>
                    <option value="ACADEMIA">Academia Preuniversitaria</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    Grado o aula
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: 5to Secundaria"
                    value={formData.gradeOrClass}
                    onChange={(e) => setFormData({ ...formData, gradeOrClass: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {selectedRole === 'DOCENTE' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    Nivel *
                  </label>
                  <select
                    value={formData.level}
                    onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                    className={inputClass}
                  >
                    <option value="SECUNDARIA">Secundaria</option>
                    <option value="PRIMARIA">Primaria</option>
                    <option value="ACADEMIA">Academia Preuniversitaria</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    Área o curso
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Matemática"
                    value={formData.gradeOrClass}
                    onChange={(e) => setFormData({ ...formData, gradeOrClass: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {selectedRole === 'ALUMNO' && (
              <div className="space-y-4 pt-3 border-t border-slate-200">
                <h2 className="text-base font-bold text-slate-900">
                  Apoderado (opcional)
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-800 mb-1.5">
                      Nombre
                    </label>
                    <input
                      type="text"
                      placeholder="Nombre del apoderado"
                      value={formData.parentName}
                      onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-800 mb-1.5">
                      DNI
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      placeholder="8 dígitos"
                      value={formData.parentDni}
                      onChange={(e) => setFormData({ ...formData, parentDni: e.target.value })}
                      className={`${inputClass} font-mono font-bold`}
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-12 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold py-3.5 px-4 rounded-xl transition flex items-center justify-center text-sm disabled:opacity-50"
            >
              {loading ? 'Registrando...' : 'Registrarme'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
