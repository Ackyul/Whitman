'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useWhitman } from '../../context/WhitmanContext';
import {
  markAttendance,
  updateAttendanceStatus,
  fetchAttendanceScheduleApi,
  saveAttendanceScheduleApi,
  AttendanceSchedule,
} from '../../lib/api';
import { soundFX } from '../../lib/soundFX';
import {
  ScanLine,
  CheckCircle2,
  AlertCircle,
  Maximize2,
  Lock,
  ArrowLeft,
  ShieldCheck,
  LogIn,
  LogOut,
  Search,
  Printer,
  Clock,
  X,
} from 'lucide-react';

export default function GaritaTotemRoute() {
  const { currentUser, attendance, students, refreshData } = useWhitman();
  const [dniScan, setDniScan] = useState('');
  const dniScanRef = useRef(dniScan);
  useEffect(() => {
    dniScanRef.current = dniScan;
  }, [dniScan]);

  const [loading, setLoading] = useState(false);
  const [lastScanResult, setLastScanResult] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const soundEnabled = true;

  // Modo de escaneo: INGRESO o SALIDA
  const [scanMode, setScanMode] = useState<'INGRESO' | 'SALIDA'>('INGRESO');

  // Búsqueda Manual para alumnos sin carnet físico
  const [manualSearch, setManualSearch] = useState('');
  const manualInputRef = useRef<HTMLInputElement>(null);

  // Modal para Justificar Asistencia
  const [justifyingRecord, setJustifyingRecord] = useState<any | null>(null);
  const [justificationReason, setJustificationReason] = useState('Motivo de salud / cita médica');
  const [savingJustification, setSavingJustification] = useState(false);

  // Modal de Impresión del Parte Diario Oficial
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Horarios de Entrada y Salida (editable directo desde Garita)
  const [schedule, setSchedule] = useState<AttendanceSchedule>({
    entryStart: '07:00',
    entryEnd: '08:00',
    entryTolerance: '08:30',
    exitStart: '13:00',
    exitEnd: '15:00',
  });
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleForm, setScheduleForm] = useState<AttendanceSchedule>({
    entryStart: '07:00',
    entryEnd: '08:00',
    entryTolerance: '08:30',
    exitStart: '13:00',
    exitEnd: '15:00',
  });
  const [savingSchedule, setSavingSchedule] = useState(false);

  const clearTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isProcessingRef = useRef(false);

  const isAuthorized =
    currentUser &&
    (currentUser.role === 'ADMIN' ||
      (currentUser.role === 'DOCENTE' &&
        (currentUser.hierarchy === 'JEFE_NORMAS' ||
          currentUser.hierarchy === 'AUXILIAR' ||
          currentUser.hierarchy === 'DIRECTOR' ||
          /auxiliar|normas|director/i.test(currentUser.hierarchyTitle || ''))));

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchAttendanceScheduleApi()
      .then((sched) => {
        setSchedule(sched);
        setScheduleForm(sched);
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const current = `${hh}:${mm}`;
        setScanMode(current >= sched.exitStart ? 'SALIDA' : 'INGRESO');
      })
      .catch(() => {
        const hour = new Date().getHours();
        setScanMode(hour >= 12 ? 'SALIDA' : 'INGRESO');
      });
  }, []);

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchedule(true);
    try {
      await saveAttendanceScheduleApi(scheduleForm);
      setSchedule(scheduleForm);
      setShowScheduleModal(false);
    } catch (err: any) {
      alert(err.message || 'Error al guardar horarios');
    } finally {
      setSavingSchedule(false);
    }
  };

  // Escucha global de teclado (pistola lectora o tecleo)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      if (e.key === 'F2') {
        e.preventDefault();
        setScanMode((prev) => (prev === 'INGRESO' ? 'SALIDA' : 'INGRESO'));
        inputRef.current?.focus();
        return;
      }

      const activeEl = document.activeElement;
      const isInputFocused = activeEl === inputRef.current;
      const isManualSearchFocused = activeEl === manualInputRef.current;

      if (
        isManualSearchFocused ||
        (activeEl &&
          (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') &&
          !isInputFocused)
      ) {
        return;
      }

      if (isInputFocused) {
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const targetDni = dniScanRef.current.trim();
        if (targetDni) processScan(targetDni);
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setDniScan((prev) => prev.slice(0, -1));
        inputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setDniScan('');
        inputRef.current?.focus();
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        setDniScan((prev) => prev + e.key);
        inputRef.current?.focus();
        return;
      }
    };

    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const isInteractive = target.closest('button, a, select, textarea, input');
      if (!isInteractive) {
        inputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    document.addEventListener('click', handleGlobalClick);

    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      document.removeEventListener('click', handleGlobalClick);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [scanMode]);

  const processScan = async (rawDni: string, forcedMode?: 'INGRESO' | 'SALIDA') => {
    const cleanDni = rawDni.trim();
    if (!cleanDni || isProcessingRef.current) return;

    isProcessingRef.current = true;
    const currentMode = forcedMode || scanMode;

    setLoading(true);
    setErrorMessage(null);

    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }

    try {
      const res = await markAttendance({
        dni: cleanDni,
        method: 'DNI_MANUAL',
        scanType: currentMode,
      });

      const record = res.data;

      if (soundEnabled) {
        if (currentMode === 'SALIDA') {
          soundFX.playSalida();
        } else if (record?.status === 'PRESENTE') {
          soundFX.playPuntual();
        } else {
          soundFX.playTardanza();
        }
      }

      setLastScanResult({
        record,
        user: res.user,
        scanMode: currentMode,
        timestamp: new Date().toLocaleTimeString('es-PE'),
      });

      setDniScan('');
      setManualSearch('');
      refreshData();

      clearTimerRef.current = setTimeout(() => {
        setLastScanResult(null);
      }, 7000);
    } catch (err: any) {
      if (soundEnabled) {
        soundFX.playError();
      }
      setErrorMessage(err.message || 'DNI o carnet no reconocido');
      clearTimerRef.current = setTimeout(() => setErrorMessage(null), 4000);
    } finally {
      isProcessingRef.current = false;
      setLoading(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  };

  const handleQuickChangeToPuntual = async (recordId: string) => {
    try {
      await updateAttendanceStatus(recordId, 'PRESENTE', 'Corregido a puntual');
      refreshData();
      if (lastScanResult && lastScanResult.record.id === recordId) {
        setLastScanResult({
          ...lastScanResult,
          record: { ...lastScanResult.record, status: 'PRESENTE' },
        });
      }
    } catch (err: any) {
      alert(err.message || 'Error al actualizar');
    }
  };

  const handleSaveJustification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!justifyingRecord) return;
    setSavingJustification(true);
    try {
      await updateAttendanceStatus(justifyingRecord.id, 'JUSTIFICADO', justificationReason);
      setJustifyingRecord(null);
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Error al justificar');
    } finally {
      setSavingJustification(false);
    }
  };

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const todayAttendance = attendance.filter((a) => a.date?.startsWith(todayStr));
  const totalIngresos = todayAttendance.filter((a) => a.time).length;
  const totalSalidas = todayAttendance.filter((a) => Boolean(a.exitTime)).length;
  const totalPuntuales = todayAttendance.filter((a) => a.status === 'PRESENTE').length;
  const totalTardanzas = todayAttendance.filter((a) => a.status === 'TARDANZA').length;
  const totalJustificados = todayAttendance.filter((a) => a.status === 'JUSTIFICADO').length;

  const manualFilteredStudents = manualSearch.trim()
    ? students
        .filter(
          (s) =>
            s.name.toLowerCase().includes(manualSearch.toLowerCase()) ||
            s.dni.includes(manualSearch.trim())
        )
        .slice(0, 5)
    : [];

  const statusText = (status: string) =>
    status === 'PRESENTE' ? 'Puntual' : status === 'TARDANZA' ? 'Tardanza' : 'Justificado';

  const statusClass = (status: string) =>
    status === 'PRESENTE'
      ? 'bg-emerald-100 text-emerald-900'
      : status === 'TARDANZA'
      ? 'bg-amber-100 text-amber-900'
      : 'bg-blue-100 text-blue-900';

  if (!isAuthorized) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-800 flex items-center justify-center mx-auto border border-rose-200">
          <Lock className="w-8 h-8 text-rose-700" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">
            Acceso restringido
          </h1>
          <p className="text-sm text-slate-600">
            Solo disponible para Normas y Disciplina o Dirección.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center gap-2 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-5 py-3 rounded-xl transition text-sm"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Iniciar sesión</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* Cabecera simple */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard"
            aria-label="Volver al inicio"
            className="min-h-11 min-w-11 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">Garita</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setScheduleForm(schedule);
              setShowScheduleModal(true);
            }}
            className="min-h-11 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-sm font-bold transition flex items-center gap-2"
          >
            <Clock className="w-4 h-4 text-burgundy-900" />
            <span>Horarios</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="min-h-11 px-4 py-2.5 bg-burgundy-900 hover:bg-burgundy-800 text-white rounded-xl text-sm font-bold transition flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Parte diario</span>
          </button>

          <button
            type="button"
            onClick={toggleFullScreen}
            className="min-h-11 min-w-11 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl transition"
            title="Pantalla completa"
            aria-label="Pantalla completa"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PANTALLA DE ESCANEO ENORME Y SIMPLE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Terminal de escaneo (7 columnas en desktop) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
          {/* Selector gigante Entrada / Salida */}
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setScanMode('INGRESO');
                inputRef.current?.focus();
              }}
              className={`min-h-14 rounded-xl font-black text-base sm:text-lg flex items-center justify-center gap-2 transition ${
                scanMode === 'INGRESO'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-5 h-5" />
              <span>Entrada</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setScanMode('SALIDA');
                inputRef.current?.focus();
              }}
              className={`min-h-14 rounded-xl font-black text-base sm:text-lg flex items-center justify-center gap-2 transition ${
                scanMode === 'SALIDA'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogOut className="w-5 h-5" />
              <span>Salida</span>
            </button>
          </div>

          {/* Input enorme de escaneo */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              ref={inputRef}
              type="text"
              placeholder={
                scanMode === 'INGRESO' ? 'Escanear carnet o DNI' : 'Escanear salida o DNI'
              }
              value={dniScan}
              onChange={(e) => setDniScan(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  processScan(dniScan);
                }
              }}
              className={`flex-1 px-4 py-5 sm:py-6 text-2xl sm:text-3xl font-mono font-black text-slate-900 border-2 rounded-2xl focus:outline-none ${
                scanMode === 'INGRESO'
                  ? 'border-emerald-500 focus:ring-2 focus:ring-emerald-200'
                  : 'border-amber-500 focus:ring-2 focus:ring-amber-200'
              }`}
            />
            <button
              type="button"
              onClick={() => processScan(dniScan)}
              disabled={loading}
              className={`min-h-14 px-6 rounded-2xl text-base font-black text-white transition disabled:opacity-50 shrink-0 ${
                scanMode === 'INGRESO'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {loading ? '...' : 'Registrar'}
            </button>
          </div>

          {/* Búsqueda manual rápida (sin carnet) */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={manualInputRef}
                type="text"
                placeholder="Buscar alumno sin carnet por nombre o DNI"
                value={manualSearch}
                onChange={(e) => setManualSearch(e.target.value)}
                className="w-full pl-10 pr-10 py-3 text-base sm:text-sm rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:border-burgundy-700"
              />
              {manualSearch && (
                <button
                  type="button"
                  onClick={() => setManualSearch('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {manualFilteredStudents.length > 0 && (
              <ul className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                {manualFilteredStudents.map((st) => (
                  <li
                    key={st.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{st.name}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        DNI {st.dni} · {st.gradeOrClass}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => processScan(st.dni, 'INGRESO')}
                        className="flex-1 sm:flex-none min-h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
                      >
                        Entrada
                      </button>
                      <button
                        type="button"
                        onClick={() => processScan(st.dni, 'SALIDA')}
                        className="flex-1 sm:flex-none min-h-11 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm"
                      >
                        Salida
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Confirmación gigante (5 columnas en desktop) */}
        <div className="lg:col-span-5 flex flex-col">
          {lastScanResult ? (
            <div
              className={`h-full min-h-[260px] rounded-2xl p-6 border-2 flex flex-col items-center justify-center text-center space-y-4 ${
                lastScanResult.scanMode === 'SALIDA'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : lastScanResult.record.status === 'PRESENTE'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div
                className={`w-20 h-20 rounded-full flex items-center justify-center text-white ${
                  lastScanResult.scanMode === 'SALIDA'
                    ? 'bg-amber-500'
                    : lastScanResult.record.status === 'PRESENTE'
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
                }`}
              >
                <CheckCircle2 className="w-12 h-12 stroke-[2.5]" />
              </div>

              <div className="space-y-1.5">
                <span
                  className={`inline-block font-bold text-sm px-4 py-1 rounded-full text-white ${
                    lastScanResult.scanMode === 'SALIDA'
                      ? 'bg-amber-600'
                      : lastScanResult.record.status === 'PRESENTE'
                      ? 'bg-emerald-600'
                      : 'bg-amber-600'
                  }`}
                >
                  {lastScanResult.scanMode === 'SALIDA'
                    ? 'Salida registrada'
                    : lastScanResult.record.status === 'PRESENTE'
                    ? 'Ingreso puntual'
                    : 'Ingreso con tardanza'}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 pt-1">
                  {lastScanResult.record.userName}
                </h2>
                <p className="text-sm font-semibold text-slate-700">
                  {lastScanResult.record.gradeOrClass} · DNI {lastScanResult.record.userDni}
                </p>
              </div>

              {lastScanResult.scanMode === 'INGRESO' &&
                lastScanResult.record.status === 'TARDANZA' && (
                  <button
                    type="button"
                    onClick={() => handleQuickChangeToPuntual(lastScanResult.record.id)}
                    className="min-h-11 px-4 rounded-xl bg-white text-emerald-900 border border-emerald-300 hover:bg-emerald-50 text-sm font-bold transition"
                  >
                    Cambiar a puntual
                  </button>
                )}
            </div>
          ) : errorMessage ? (
            <div className="h-full min-h-[260px] rounded-2xl p-6 border-2 border-rose-300 bg-rose-50 text-rose-950 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-rose-500 text-white flex items-center justify-center">
                <AlertCircle className="w-10 h-10 stroke-[2.5]" />
              </div>
              <h2 className="text-xl font-black text-rose-900">No se pudo registrar</h2>
              <p className="text-sm text-rose-800">{errorMessage}</p>
            </div>
          ) : (
            <div className="h-full min-h-[260px] rounded-2xl p-6 border-2 border-dashed border-slate-200 bg-white flex flex-col items-center justify-center text-center space-y-2">
              <ScanLine className="w-12 h-12 text-slate-300" />
              <h2 className="text-lg font-bold text-slate-800">Listo para escanear</h2>
              <p className="text-sm text-slate-500">
                Modo {scanMode === 'INGRESO' ? 'entrada' : 'salida'} (F2 para cambiar)
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Resumen compacto de hoy */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">Ingresos hoy</span>
          <span className="text-2xl font-black text-slate-900">{totalIngresos}</span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">Puntuales</span>
          <span className="text-2xl font-black text-emerald-700">{totalPuntuales}</span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">Tardanzas</span>
          <span className="text-2xl font-black text-amber-700">{totalTardanzas}</span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs text-slate-500 block">Salidas</span>
          <span className="text-2xl font-black text-slate-900">{totalSalidas}</span>
        </div>
      </div>

      {/* Últimos registros de hoy */}
      {todayAttendance.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Registros de hoy ({todayAttendance.length})
            </h2>
          </div>

          {/* Móvil: tarjetas */}
          <ul className="md:hidden divide-y divide-slate-100">
            {todayAttendance.slice(0, 15).map((att) => (
              <li key={att.id} className="py-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{att.userName}</p>
                    <p className="text-xs text-slate-500">
                      {att.gradeOrClass} · <span className="font-mono">{att.time || '—'}</span>
                    </p>
                  </div>
                  <span
                    className={`font-bold px-2.5 py-1 rounded-full text-xs ${statusClass(
                      att.status
                    )}`}
                  >
                    {statusText(att.status)}
                  </span>
                </div>

                {att.status !== 'JUSTIFICADO' && (
                  <div className="flex items-center gap-2">
                    {att.status === 'TARDANZA' && (
                      <button
                        type="button"
                        onClick={() => handleQuickChangeToPuntual(att.id)}
                        className="flex-1 min-h-11 px-3 rounded-xl text-sm font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100"
                      >
                        Puntual
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setJustifyingRecord(att)}
                      className="flex-1 min-h-11 px-3 rounded-xl text-sm font-bold text-slate-800 bg-slate-100 hover:bg-slate-200"
                    >
                      Justificar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {/* Escritorio: tabla */}
          <div className="hidden md:block max-h-72 overflow-y-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-white text-xs font-bold text-slate-500 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">Hora</th>
                  <th className="py-2.5 px-3">Alumno</th>
                  <th className="py-2.5 px-3">Aula</th>
                  <th className="py-2.5 px-3">Estado</th>
                  <th className="py-2.5 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {todayAttendance.slice(0, 15).map((att) => (
                  <tr key={att.id} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                      {att.time || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{att.userName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{att.gradeOrClass}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-bold px-2.5 py-1 rounded-full text-xs ${statusClass(
                          att.status
                        )}`}
                      >
                        {statusText(att.status)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {att.status === 'TARDANZA' && (
                          <button
                            type="button"
                            onClick={() => handleQuickChangeToPuntual(att.id)}
                            className="text-xs font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg"
                          >
                            Puntual
                          </button>
                        )}
                        {att.status !== 'JUSTIFICADO' && (
                          <button
                            type="button"
                            onClick={() => setJustifyingRecord(att)}
                            className="text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg"
                          >
                            Justificar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Justificación (bottom-sheet en móvil) */}
      {justifyingRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-5 space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base text-slate-900">Justificar asistencia</h3>
              <button
                type="button"
                onClick={() => setJustifyingRecord(null)}
                aria-label="Cerrar"
                className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 font-semibold">
              {justifyingRecord.userName} ({justifyingRecord.gradeOrClass})
            </p>

            <form onSubmit={handleSaveJustification} className="space-y-4">
              <select
                value={justificationReason}
                onChange={(e) => setJustificationReason(e.target.value)}
                className="w-full text-base sm:text-sm font-semibold border border-slate-300 rounded-xl px-3.5 py-3 bg-white"
              >
                <option value="Motivo de salud / cita médica">Motivo de salud / cita médica</option>
                <option value="Permiso por trámite personal o familiar">
                  Permiso por trámite familiar
                </option>
                <option value="Tolerancia autorizada por Normas">Tolerancia autorizada</option>
                <option value="Fuerza mayor / transporte">Fuerza mayor / transporte</option>
              </select>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setJustifyingRecord(null)}
                  className="w-full sm:w-auto min-h-11 px-4 py-3 rounded-xl text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingJustification}
                  className="w-full sm:w-auto min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-3 rounded-xl text-sm disabled:opacity-50"
                >
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Imprimible (bottom-sheet en móvil) */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full p-5 sm:p-6 space-y-5 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 print:hidden">
              <h3 className="font-bold text-base text-slate-900">Parte diario</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  aria-label="Cerrar"
                  className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-slate-900" id="parte-diario-print">
              <div className="border-b pb-3 text-center">
                <h1 className="text-xl font-black tracking-wider">WILLMAN — ACADEMIA Y COLEGIO</h1>
                <p className="text-xs font-bold text-slate-600">
                  PARTE DIARIO DE ASISTENCIA Y PUNTUALIDAD
                </p>
                <p className="text-xs text-slate-500">
                  Fecha: {todayStr} · Hora: {new Date().toLocaleTimeString('es-PE')}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div>
                  <strong>Total:</strong> {totalIngresos}
                </div>
                <div className="text-emerald-800">
                  <strong>Puntuales:</strong> {totalPuntuales}
                </div>
                <div className="text-amber-800">
                  <strong>Tardanzas:</strong> {totalTardanzas}
                </div>
                <div className="text-blue-800">
                  <strong>Justificados:</strong> {totalJustificados}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-bold border-b">
                    <tr>
                      <th className="p-2">#</th>
                      <th className="p-2">Hora</th>
                      <th className="p-2">DNI</th>
                      <th className="p-2">Alumno</th>
                      <th className="p-2">Aula</th>
                      <th className="p-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {todayAttendance.map((rec, i) => (
                      <tr key={rec.id}>
                        <td className="p-2 text-slate-400">{i + 1}</td>
                        <td className="p-2 font-mono font-bold">{rec.time || '—'}</td>
                        <td className="p-2 font-mono">{rec.userDni}</td>
                        <td className="p-2 font-bold">{rec.userName}</td>
                        <td className="p-2">{rec.gradeOrClass}</td>
                        <td className="p-2 uppercase font-bold">{rec.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-8 grid grid-cols-2 gap-8 text-center text-xs">
                <div>
                  <div className="border-t border-slate-400 w-36 mx-auto pt-1" />
                  <p className="font-bold">Normas y Disciplina</p>
                </div>
                <div>
                  <div className="border-t border-slate-400 w-36 mx-auto pt-1" />
                  <p className="font-bold">Dirección General</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIGURAR HORARIOS DE ENTRADA Y SALIDA */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Horarios de Garita</h3>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSchedule} className="space-y-4">
              <div className="space-y-3">
                <p className="text-xs font-bold text-emerald-800 uppercase">Entrada</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Inicio</label>
                    <input
                      type="time"
                      required
                      value={scheduleForm.entryStart}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, entryStart: e.target.value })}
                      className="w-full text-base sm:text-sm font-mono font-bold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Límite puntual</label>
                    <input
                      type="time"
                      required
                      value={scheduleForm.entryEnd}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, entryEnd: e.target.value })}
                      className="w-full text-base sm:text-sm font-mono font-bold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Tolerancia tardanza</label>
                  <input
                    type="time"
                    required
                    value={scheduleForm.entryTolerance}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, entryTolerance: e.target.value })}
                    className="w-full text-base sm:text-sm font-mono font-bold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-amber-800 uppercase">Salida</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Inicio</label>
                    <input
                      type="time"
                      required
                      value={scheduleForm.exitStart}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, exitStart: e.target.value })}
                      className="w-full text-base sm:text-sm font-mono font-bold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Fin</label>
                    <input
                      type="time"
                      required
                      value={scheduleForm.exitEnd}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, exitEnd: e.target.value })}
                      className="w-full text-base sm:text-sm font-mono font-bold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition disabled:opacity-50"
                >
                  {savingSchedule ? 'Guardando...' : 'Guardar horarios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
