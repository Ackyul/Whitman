'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useWhitman } from '../context/WhitmanContext';
import { updateUserPasswordApi } from '../lib/api';
import {
  Settings,
  LogOut,
  CheckCircle2,
  X,
  ChevronDown,
  IdCard,
  ArrowLeftRight,
} from 'lucide-react';
import { StudentCardModal } from './StudentCardModal';

export const UserBubbleMenu: React.FC = () => {
  const router = useRouter();
  const { currentUser, logout, updateUserProfile, currentRole, switchRole } = useWhitman();
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentUser) {
      setPhone(currentUser.phone || '');
      setEmail(currentUser.email || '');
      setParentPhone(currentUser.parentPhone || '');
    }
  }, [currentUser, modalOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleToggleMenu = () => {
      setMenuOpen((prev) => !prev);
    };
    const handleOpenProfileModal = () => {
      setMenuOpen(false);
      setModalOpen(true);
    };
    window.addEventListener('whitman-toggle-user-menu', handleToggleMenu);
    window.addEventListener('whitman-open-profile-modal', handleOpenProfileModal);
    return () => {
      window.removeEventListener('whitman-toggle-user-menu', handleToggleMenu);
      window.removeEventListener('whitman-open-profile-modal', handleOpenProfileModal);
    };
  }, []);

  if (!currentUser) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({
      phone: phone.trim(),
      email: email.trim(),
      parentPhone: parentPhone.trim(),
    });

    if (newPassword.trim()) {
      try {
        await updateUserPasswordApi(currentUser.dni, newPassword.trim());
        setNewPassword('');
      } catch (err: any) {
        alert(err.message || 'Error al cambiar contraseña');
        return;
      }
    }

    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      setModalOpen(false);
    }, 900);
  };

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    router.push('/login');
  };

  const avatarInitial = currentUser.name.trim().charAt(0).toUpperCase();

  const roleDisplay = currentUser.hierarchyTitle
    ? currentUser.hierarchyTitle
    : currentUser.role === 'ALUMNO'
    ? 'Alumno'
    : currentUser.role === 'PADRE'
    ? 'Familia'
    : 'Docente';

  const canSwitchRoles = Boolean(
    currentUser.dni?.trim() === '61460126' ||
      currentUser.email?.toLowerCase().trim() === '949237217yoshua@gmail.com'
  );

  const inputClass =
    'w-full px-3.5 py-3 rounded-xl border border-slate-300 focus:border-burgundy-900 focus:ring-2 focus:ring-burgundy-100 text-base sm:text-sm text-slate-900 outline-none transition';

  return (
    <>
      <div className="relative z-40" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className="min-h-11 flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-900 pl-1.5 pr-3 py-1.5 rounded-full border border-slate-200 transition active:scale-95"
          aria-expanded={menuOpen}
          aria-label="Menú de usuario"
        >
          <div className="w-8 h-8 rounded-full bg-burgundy-900 text-white font-bold flex items-center justify-center text-sm shrink-0">
            {avatarInitial}
          </div>

          <span className="hidden sm:block text-sm font-bold text-slate-900 truncate max-w-[140px]">
            {currentUser.name}
          </span>

          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${
              menuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {menuOpen && (
          <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
            {/* Usuario actual */}
            <div className="px-4 py-3.5 border-b border-slate-100">
              <p className="text-sm font-bold text-slate-900 truncate">{currentUser.name}</p>
              <p className="text-xs text-slate-500 mt-0.5">{roleDisplay}</p>
            </div>

            {/* Acciones principales */}
            <div className="p-2 space-y-1">
              {(currentRole === 'ALUMNO' || currentUser.role === 'ALUMNO') && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowCardModal(true);
                  }}
                  className="w-full min-h-12 flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold text-slate-800 hover:bg-slate-100 transition"
                >
                  <IdCard className="w-5 h-5 text-burgundy-900 shrink-0" />
                  <span>Mi carnet</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setModalOpen(true);
                }}
                className="w-full min-h-12 flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold text-slate-800 hover:bg-slate-100 transition"
              >
                <Settings className="w-5 h-5 text-slate-600 shrink-0" />
                <span>Mi perfil</span>
              </button>
            </div>

            {/* Cambio de rol (solo cuenta autorizada) */}
            {canSwitchRoles && (
              <div className="p-2 border-t border-slate-100 space-y-1">
                <p className="text-xs font-semibold text-slate-500 px-3.5 py-1">
                  Cambiar rol
                </p>
                {(['DOCENTE', 'PADRE', 'ALUMNO'] as const)
                  .filter((r) => r !== currentRole)
                  .map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        const res = await switchRole(r);
                        if (!res.success) {
                          router.push('/login');
                        }
                      }}
                      className="w-full min-h-11 flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-100 hover:text-burgundy-900 transition"
                    >
                      <ArrowLeftRight className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>
                        {r === 'PADRE' ? 'Modo familia' : r === 'DOCENTE' ? 'Modo docente' : 'Modo alumno'}
                      </span>
                    </button>
                  ))}
              </div>
            )}

            {/* Cerrar sesión */}
            <div className="p-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-12 flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold text-rose-700 hover:bg-rose-50 transition"
              >
                <LogOut className="w-5 h-5 text-rose-600 shrink-0" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Mi perfil (portaled a document.body para no quedar recortado por el header con backdrop-blur) */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
                <h3 className="text-lg font-black text-slate-900">Mi perfil</h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-w-11 min-h-11 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition"
                  aria-label="Cerrar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
                {savedSuccess && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Cambios guardados.</span>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    DNI
                  </label>
                  <div className="bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-3 text-slate-700 font-mono font-bold text-sm">
                    {currentUser.dni}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="987 654 321"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">
                    Correo
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="correo@ejemplo.com"
                    className={inputClass}
                  />
                </div>

                {currentUser.role === 'ALUMNO' && (
                  <div>
                    <label className="block text-sm font-bold text-slate-800 mb-1.5">
                      Teléfono del apoderado
                    </label>
                    <input
                      type="tel"
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="981 122 334"
                      className={inputClass}
                    />
                  </div>
                )}

                {currentUser.role !== 'PADRE' && (
                  <div className="pt-2 border-t border-slate-200">
                    <label className="block text-sm font-bold text-slate-800 mb-1.5">
                      Nueva contraseña
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Déjalo vacío para no cambiarla"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                )}

                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="w-full sm:w-auto min-h-11 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-full sm:w-auto min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-5 py-3 text-sm transition"
                  >
                    Guardar
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {showCardModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <StudentCardModal
            student={currentUser}
            onClose={() => setShowCardModal(false)}
          />,
          document.body
        )}
    </>
  );
};
