'use client';

import React, { useState, useEffect } from 'react';
import {
  AttendanceRecord,
  AttendanceStatus,
  EducationLevel,
  User,
  WhitmanStats,
} from '../types';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Save,
  LogIn,
  LogOut,
  CalendarCheck,
  ShieldCheck,
  Search,
  ClipboardList,
  X,
  Scale,
  ArrowRightLeft,
} from 'lucide-react';
import {
  fetchAttendanceScheduleApi,
  saveAttendanceScheduleApi,
  updateAttendanceStatus,
  AttendanceSchedule,
} from '../lib/api';

interface AttendanceLiveProps {
  records: AttendanceRecord[];
  students: User[];
  stats: WhitmanStats | null;
  onRefresh: () => void;
}

const statusLabel = (status: AttendanceStatus) => {
  switch (status) {
    case 'PRESENTE':
      return 'Puntual';
    case 'TARDANZA':
      return 'Tardanza';
    case 'FALTA':
      return 'Falta';
    case 'JUSTIFICADO':
      return 'Justificado';
  }
};

const statusPillClass = (status: AttendanceStatus) => {
  switch (status) {
    case 'PRESENTE':
      return 'bg-emerald-100 text-emerald-900';
    case 'TARDANZA':
      return 'bg-amber-100 text-amber-900';
    case 'FALTA':
      return 'bg-rose-100 text-rose-900';
    case 'JUSTIFICADO':
      return 'bg-blue-100 text-blue-900';
  }
};

const statusDotClass = (status: AttendanceStatus) => {
  switch (status) {
    case 'PRESENTE':
      return 'bg-emerald-600';
    case 'TARDANZA':
      return 'bg-amber-500';
    case 'FALTA':
      return 'bg-rose-600';
    case 'JUSTIFICADO':
      return 'bg-blue-600';
  }
};

export const AttendanceLive: React.FC<AttendanceLiveProps> = ({
  records,
  students,
  stats,
  onRefresh,
}) => {
  // Pestaña activa: 'registros', 'diferencia' o 'horarios'
  const [activeTab, setActiveTab] = useState<'horarios' | 'registros' | 'diferencia'>('registros');

  // Estados de comparación de diferencia entre días
  const [compareDateA, setCompareDateA] = useState(() => new Date().toISOString().split('T')[0]);
  const [compareDateB, setCompareDateB] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });
  const [compareDiffFilter, setCompareDiffFilter] = useState<
    'TODOS' | 'SOLO_DIFERENCIAS' | 'FALTARON_B' | 'NUEVOS_B' | 'CAMBIO_PUNTUALIDAD'
  >('TODOS');
  const [compareSearchQuery, setCompareSearchQuery] = useState('');

  // Configuración de Horarios de Asistencia
  const [schedule, setSchedule] = useState<AttendanceSchedule>({
    entryStart: '07:00',
    entryEnd: '08:00',
    entryTolerance: '08:30',
    exitStart: '13:00',
    exitEnd: '15:00',
  });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleFeedback, setScheduleFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Estados de Búsqueda y Filtros en la vista de Registros
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLevel, setFilterLevel] = useState<'TODOS' | EducationLevel>('TODOS');
  const [filterStatus, setFilterStatus] = useState<'TODOS' | AttendanceStatus>('TODOS');
  const [dateFilterMode, setDateFilterMode] = useState<'HOY' | 'TODAS' | 'CUSTOM'>('HOY');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().split('T')[0]);

  useEffect(() => {
    fetchAttendanceScheduleApi()
      .then((data) => {
        if (data) setSchedule(data);
      })
      .catch((err) => console.error('Error cargando horario de asistencia:', err));
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayRecordsCount = records.filter((r) => r.date === todayStr).length;

  const getCurrentMode = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const current = `${hh}:${mm}`;

    if (current >= schedule.entryStart && current <= schedule.entryEnd) {
      return {
        label: `Entrada puntual (hasta ${schedule.entryEnd})`,
        badgeColor: 'bg-emerald-50 text-emerald-900 border-emerald-200',
        icon: LogIn,
      };
    } else if (current > schedule.entryEnd && current <= schedule.entryTolerance) {
      return {
        label: `Tolerancia / tardanza (hasta ${schedule.entryTolerance})`,
        badgeColor: 'bg-amber-50 text-amber-900 border-amber-200',
        icon: Clock,
      };
    } else if (current >= schedule.exitStart && current <= schedule.exitEnd) {
      return {
        label: `Salida activa (hasta ${schedule.exitEnd})`,
        badgeColor: 'bg-indigo-50 text-indigo-900 border-indigo-200',
        icon: LogOut,
      };
    } else if (current > schedule.entryTolerance && current < schedule.exitStart) {
      return {
        label: 'Horario de clases',
        badgeColor: 'bg-slate-50 text-slate-700 border-slate-200',
        icon: CalendarCheck,
      };
    } else {
      return {
        label: 'Modo automático',
        badgeColor: 'bg-slate-50 text-slate-700 border-slate-200',
        icon: ShieldCheck,
      };
    }
  };

  const currentMode = getCurrentMode();

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchedule(true);
    setScheduleFeedback(null);
    try {
      await saveAttendanceScheduleApi(schedule);
      setScheduleFeedback({
        type: 'success',
        message: 'Horarios guardados correctamente.',
      });
      setTimeout(() => setScheduleFeedback(null), 4000);
    } catch (err: any) {
      setScheduleFeedback({
        type: 'error',
        message: err.message || 'Error al guardar los horarios.',
      });
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleChangeStatus = async (id: string, newStatus: AttendanceStatus) => {
    try {
      await updateAttendanceStatus(id, newStatus, 'Actualizado desde panel de control');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al cambiar estado');
    }
  };

  const filteredRecords = records.filter((r) => {
    if (dateFilterMode === 'HOY' && r.date !== todayStr) return false;
    if (dateFilterMode === 'CUSTOM' && r.date !== customDate) return false;
    if (filterLevel !== 'TODOS' && r.level !== filterLevel) return false;
    if (filterStatus !== 'TODOS' && r.status !== filterStatus) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = r.userName?.toLowerCase().includes(q);
      const matchDni = r.userDni?.includes(q);
      const matchClass = r.gradeOrClass?.toLowerCase().includes(q);
      if (!matchName && !matchDni && !matchClass) return false;
    }
    return true;
  });

  const renderStatusPill = (status: AttendanceStatus) => (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${statusPillClass(
        status
      )}`}
    >
      <span className={`w-2 h-2 rounded-full ${statusDotClass(status)}`} />
      {statusLabel(status)}
    </span>
  );

  // Comparativa detallada entre Fecha A y Fecha B
  const recordsCompareA = records.filter((a) => a.date === compareDateA);
  const recordsCompareB = records.filter((a) => a.date === compareDateB);

  const totalA = recordsCompareA.length;
  const totalB = recordsCompareB.length;
  const diffTotalAB = totalA - totalB;

  const presentA = recordsCompareA.filter((a) => a.status === 'PRESENTE').length;
  const presentB = recordsCompareB.filter((a) => a.status === 'PRESENTE').length;
  const diffPresentAB = presentA - presentB;

  const lateA = recordsCompareA.filter((a) => a.status === 'TARDANZA').length;
  const lateB = recordsCompareB.filter((a) => a.status === 'TARDANZA').length;
  const diffLateAB = lateA - lateB;

  const studentMapA = new Map(recordsCompareA.map((r) => [r.userDni, r]));
  const studentMapB = new Map(recordsCompareB.map((r) => [r.userDni, r]));
  const allCompareDnis = Array.from(
    new Set([...Array.from(studentMapA.keys()), ...Array.from(studentMapB.keys())])
  );

  interface StudentDayDiff {
    dni: string;
    name: string;
    gradeOrClass: string;
    level: string;
    recordA?: (typeof recordsCompareA)[0];
    recordB?: (typeof recordsCompareB)[0];
    type:
      | 'IGUAL'
      | 'FALTO_EN_B'
      | 'NUEVO_EN_B'
      | 'MEJORO_A_PUNTUAL'
      | 'PASO_A_TARDANZA'
      | 'OTRO_CAMBIO';
    label: string;
    badgeClass: string;
  }

  const comparisonItems: StudentDayDiff[] = allCompareDnis.map((dni) => {
    const recA = studentMapA.get(dni);
    const recB = studentMapB.get(dni);
    const studentInfo = (students || []).find((s) => s.dni === dni);

    const name = recA?.userName || recB?.userName || studentInfo?.name || `Alumno ${dni}`;
    const gradeOrClass = recA?.gradeOrClass || recB?.gradeOrClass || studentInfo?.gradeOrClass || '—';
    const level = recA?.level || recB?.level || studentInfo?.level || 'COLEGIO';

    if (recA && !recB) {
      return {
        dni,
        name,
        gradeOrClass,
        level,
        recordA: recA,
        recordB: undefined,
        type: 'FALTO_EN_B',
        label: 'Faltó en Día 2',
        badgeClass: 'bg-rose-100 text-rose-900',
      };
    }

    if (!recA && recB) {
      return {
        dni,
        name,
        gradeOrClass,
        level,
        recordA: undefined,
        recordB: recB,
        type: 'NUEVO_EN_B',
        label: 'Solo en Día 2',
        badgeClass: 'bg-emerald-100 text-emerald-900',
      };
    }

    if (recA && recB) {
      if (recA.status === recB.status) {
        return {
          dni,
          name,
          gradeOrClass,
          level,
          recordA: recA,
          recordB: recB,
          type: 'IGUAL',
          label: 'Sin cambios',
          badgeClass: 'bg-slate-100 text-slate-700',
        };
      }
      if (recA.status === 'TARDANZA' && recB.status === 'PRESENTE') {
        return {
          dni,
          name,
          gradeOrClass,
          level,
          recordA: recA,
          recordB: recB,
          type: 'MEJORO_A_PUNTUAL',
          label: 'Mejoró a puntual',
          badgeClass: 'bg-emerald-100 text-emerald-900',
        };
      }
      if (recA.status === 'PRESENTE' && recB.status === 'TARDANZA') {
        return {
          dni,
          name,
          gradeOrClass,
          level,
          recordA: recA,
          recordB: recB,
          type: 'PASO_A_TARDANZA',
          label: 'Pasó a tardanza',
          badgeClass: 'bg-amber-100 text-amber-900',
        };
      }
      return {
        dni,
        name,
        gradeOrClass,
        level,
        recordA: recA,
        recordB: recB,
        type: 'OTRO_CAMBIO',
        label: `${statusLabel(recA.status)} → ${statusLabel(recB.status)}`,
        badgeClass: 'bg-indigo-100 text-indigo-900',
      };
    }

    return {
      dni,
      name,
      gradeOrClass,
      level,
      type: 'IGUAL',
      label: 'Sin cambios',
      badgeClass: 'bg-slate-100 text-slate-700',
    };
  });

  const filteredComparison = comparisonItems.filter((item) => {
    if (compareDiffFilter === 'SOLO_DIFERENCIAS' && item.type === 'IGUAL') return false;
    if (compareDiffFilter === 'FALTARON_B' && item.type !== 'FALTO_EN_B') return false;
    if (compareDiffFilter === 'NUEVOS_B' && item.type !== 'NUEVO_EN_B') return false;
    if (
      compareDiffFilter === 'CAMBIO_PUNTUALIDAD' &&
      item.type !== 'MEJORO_A_PUNTUAL' &&
      item.type !== 'PASO_A_TARDANZA'
    ) {
      return false;
    }

    if (compareSearchQuery.trim()) {
      const q = compareSearchQuery.toLowerCase().trim();
      return (
        item.name.toLowerCase().includes(q) ||
        item.dni.includes(q) ||
        item.gradeOrClass.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const countAbsentB = comparisonItems.filter((i) => i.type === 'FALTO_EN_B').length;
  const countNewB = comparisonItems.filter((i) => i.type === 'NUEVO_EN_B').length;
  const countChangedPunctuality = comparisonItems.filter(
    (i) => i.type === 'MEJORO_A_PUNTUAL' || i.type === 'PASO_A_TARDANZA'
  ).length;
  const countDifferencesTotal = comparisonItems.filter((i) => i.type !== 'IGUAL').length;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    filterLevel !== 'TODOS' ||
    filterStatus !== 'TODOS' ||
    dateFilterMode !== 'HOY';

  return (
    <div className="space-y-4">
      {/* Resumen compacto de hoy */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Puntuales hoy</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {stats?.todayAttendance.present ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Tardanzas hoy</p>
          <p className="text-2xl font-black text-amber-700 mt-1">
            {stats?.todayAttendance.late ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Marcados hoy</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {stats?.todayAttendance.totalMarked ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Asistencia</p>
          <p className="text-2xl font-black text-burgundy-900 mt-1">
            {stats?.todayAttendance.attendanceRate ?? 0}%
          </p>
        </div>
      </div>

      {/* Pestañas principales (3 opciones claras, scroll horizontal en móvil) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-1.5 flex gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('registros')}
          className={`flex-1 min-h-11 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition flex items-center justify-center gap-2 ${
            activeTab === 'registros'
              ? 'bg-burgundy-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span>Registros</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-bold ${
              activeTab === 'registros'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {todayRecordsCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('diferencia')}
          className={`flex-1 min-h-11 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition flex items-center justify-center gap-2 ${
            activeTab === 'diferencia'
              ? 'bg-burgundy-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Scale className="w-4 h-4 shrink-0" />
          <span>Comparar días</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('horarios')}
          className={`flex-1 min-h-11 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition flex items-center justify-center gap-2 ${
            activeTab === 'horarios'
              ? 'bg-burgundy-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span>Horarios</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* PESTAÑA 1: REGISTROS DE ASISTENCIA                       */}
      {/* ======================================================== */}
      {activeTab === 'registros' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          {/* Fecha */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">Registros</h2>

            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setDateFilterMode('HOY')}
                className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  dateFilterMode === 'HOY'
                    ? 'bg-burgundy-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setDateFilterMode('TODAS')}
                className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  dateFilterMode === 'TODAS'
                    ? 'bg-burgundy-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Todo
              </button>
              <input
                type="date"
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value);
                  setDateFilterMode('CUSTOM');
                }}
                className={`min-h-11 px-3 rounded-xl text-base sm:text-sm font-mono font-bold border transition ${
                  dateFilterMode === 'CUSTOM'
                    ? 'bg-burgundy-900 text-white border-burgundy-900'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              />
            </div>
          </div>

          {/* Buscador y filtros */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por nombre, DNI o aula"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-10 py-3 text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-burgundy-700"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="md:col-span-3">
              <select
                value={filterLevel}
                onChange={(e) => setFilterLevel(e.target.value as any)}
                className="w-full text-base sm:text-sm px-3.5 py-3 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700 focus:outline-none focus:border-burgundy-700"
              >
                <option value="TODOS">Todos los niveles</option>
                <option value="COLEGIO">Colegio</option>
                <option value="ACADEMIA">Academia</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="w-full text-base sm:text-sm px-3.5 py-3 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700 focus:outline-none focus:border-burgundy-700"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="PRESENTE">Puntuales</option>
                <option value="TARDANZA">Tardanzas</option>
                <option value="FALTA">Faltas</option>
                <option value="JUSTIFICADO">Justificados</option>
              </select>
            </div>
          </div>

          {/* Contador y limpiar filtros */}
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-slate-600">
              <strong className="text-slate-900">{filteredRecords.length}</strong> registros
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterLevel('TODOS');
                  setFilterStatus('TODOS');
                  setDateFilterMode('HOY');
                }}
                className="text-sm font-bold text-burgundy-900 hover:underline flex items-center gap-1"
              >
                <X className="w-4 h-4" />
                <span>Limpiar filtros</span>
              </button>
            )}
          </div>

          {filteredRecords.length === 0 ? (
            <div className="py-10 text-center text-slate-400 space-y-2">
              <Search className="w-8 h-8 mx-auto" />
              <p className="text-sm text-slate-600">Sin registros para estos filtros.</p>
            </div>
          ) : (
            <>
              {/* Móvil: tarjetas */}
              <ul className="md:hidden divide-y divide-slate-100">
                {filteredRecords.map((item) => (
                  <li key={item.id} className="py-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.userName}</p>
                        <p className="text-xs text-slate-500">
                          {item.gradeOrClass} · DNI {item.userDni} · {item.date}
                        </p>
                      </div>
                      {renderStatusPill(item.status)}
                    </div>

                    <div className="flex items-center gap-4 text-sm font-mono font-bold text-slate-800">
                      <span className="inline-flex items-center gap-1.5">
                        <LogIn className="w-4 h-4 text-emerald-600" />
                        {item.time || '—'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <LogOut className="w-4 h-4 text-amber-600" />
                        {item.exitTime || (
                          <span className="font-sans font-normal text-slate-400">Pendiente</span>
                        )}
                      </span>
                    </div>

                    {item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}

                    <div className="flex items-center gap-2 pt-1">
                      {item.status !== 'PRESENTE' && (
                        <button
                          type="button"
                          onClick={() => handleChangeStatus(item.id, 'PRESENTE')}
                          className="flex-1 min-h-11 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-sm font-bold transition"
                        >
                          Marcar puntual
                        </button>
                      )}
                      {item.status !== 'JUSTIFICADO' && (
                        <button
                          type="button"
                          onClick={() => handleChangeStatus(item.id, 'JUSTIFICADO')}
                          className="flex-1 min-h-11 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition"
                        >
                          Justificar
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Escritorio: tabla */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="text-xs font-bold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-3">Estudiante</th>
                      <th className="px-3 py-3">Aula</th>
                      <th className="px-3 py-3">Fecha</th>
                      <th className="px-3 py-3">Ingreso / Salida</th>
                      <th className="px-3 py-3">Estado</th>
                      <th className="px-3 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-3 py-3">
                          <div className="font-bold text-slate-900">{item.userName}</div>
                          <div className="text-xs text-slate-500 font-mono">DNI {item.userDni}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-slate-800 font-medium">{item.gradeOrClass}</div>
                          <div className="text-xs text-slate-500">
                            {item.level === 'ACADEMIA' ? 'Academia' : 'Colegio'}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-700">{item.date}</td>
                        <td className="px-3 py-3 font-mono font-bold text-slate-800">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <LogIn className="w-3.5 h-3.5 text-emerald-600" />
                              {item.time || '—'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <LogOut className="w-3.5 h-3.5 text-amber-600" />
                              {item.exitTime || (
                                <span className="font-sans font-normal text-slate-400">Pend.</span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">{renderStatusPill(item.status)}</td>
                        <td className="px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {item.status !== 'PRESENTE' && (
                              <button
                                type="button"
                                onClick={() => handleChangeStatus(item.id, 'PRESENTE')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition"
                              >
                                Puntual
                              </button>
                            )}
                            {item.status !== 'JUSTIFICADO' && (
                              <button
                                type="button"
                                onClick={() => handleChangeStatus(item.id, 'JUSTIFICADO')}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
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
            </>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* PESTAÑA 2: COMPARAR DÍAS                                 */}
      {/* ======================================================== */}
      {activeTab === 'diferencia' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Comparar días</h2>

          {/* Selector de fechas */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1 space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                Día 1 ({totalA} registros)
              </label>
              <input
                type="date"
                value={compareDateA}
                onChange={(e) => setCompareDateA(e.target.value)}
                className="w-full font-mono text-base sm:text-sm font-bold px-3.5 py-3 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:border-burgundy-700"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const temp = compareDateA;
                setCompareDateA(compareDateB);
                setCompareDateB(temp);
              }}
              title="Intercambiar fechas"
              aria-label="Intercambiar fechas"
              className="min-h-11 min-w-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center transition shrink-0"
            >
              <ArrowRightLeft className="w-4 h-4" />
            </button>

            <div className="flex-1 space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                Día 2 ({totalB} registros)
              </label>
              <input
                type="date"
                value={compareDateB}
                onChange={(e) => setCompareDateB(e.target.value)}
                className="w-full font-mono text-base sm:text-sm font-bold px-3.5 py-3 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:border-burgundy-700"
              />
            </div>
          </div>

          {/* Resumen de diferencias */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500">Total</span>
              <p
                className={`text-xl font-black mt-0.5 ${
                  diffTotalAB > 0
                    ? 'text-emerald-700'
                    : diffTotalAB < 0
                    ? 'text-rose-700'
                    : 'text-slate-900'
                }`}
              >
                {diffTotalAB > 0 ? `+${diffTotalAB}` : diffTotalAB}
              </p>
              <p className="text-xs text-slate-500">
                {totalA} vs {totalB}
              </p>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500">Puntuales</span>
              <p
                className={`text-xl font-black mt-0.5 ${
                  diffPresentAB > 0
                    ? 'text-emerald-700'
                    : diffPresentAB < 0
                    ? 'text-rose-700'
                    : 'text-slate-900'
                }`}
              >
                {diffPresentAB > 0 ? `+${diffPresentAB}` : diffPresentAB}
              </p>
              <p className="text-xs text-slate-500">
                {presentA} vs {presentB}
              </p>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500">Tardanzas</span>
              <p
                className={`text-xl font-black mt-0.5 ${
                  diffLateAB < 0
                    ? 'text-emerald-700'
                    : diffLateAB > 0
                    ? 'text-amber-700'
                    : 'text-slate-900'
                }`}
              >
                {diffLateAB > 0 ? `+${diffLateAB}` : diffLateAB}
              </p>
              <p className="text-xs text-slate-500">
                {lateA} vs {lateB}
              </p>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500">Con cambios</span>
              <p className="text-xl font-black text-burgundy-900 mt-0.5">
                {countDifferencesTotal}
              </p>
              <p className="text-xs text-slate-500">
                {countAbsentB} faltaron · {countNewB} nuevos
              </p>
            </div>
          </div>

          {/* Filtros y buscador */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCompareDiffFilter('TODOS')}
                className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  compareDiffFilter === 'TODOS'
                    ? 'bg-burgundy-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Todos ({comparisonItems.length})
              </button>
              <button
                type="button"
                onClick={() => setCompareDiffFilter('SOLO_DIFERENCIAS')}
                className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  compareDiffFilter === 'SOLO_DIFERENCIAS'
                    ? 'bg-burgundy-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Cambios ({countDifferencesTotal})
              </button>
              <button
                type="button"
                onClick={() => setCompareDiffFilter('FALTARON_B')}
                className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  compareDiffFilter === 'FALTARON_B'
                    ? 'bg-rose-700 text-white'
                    : 'bg-rose-50 text-rose-900 hover:bg-rose-100'
                }`}
              >
                Faltaron Día 2 ({countAbsentB})
              </button>
              <button
                type="button"
                onClick={() => setCompareDiffFilter('NUEVOS_B')}
                className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  compareDiffFilter === 'NUEVOS_B'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                Solo Día 2 ({countNewB})
              </button>
              <button
                type="button"
                onClick={() => setCompareDiffFilter('CAMBIO_PUNTUALIDAD')}
                className={`min-h-11 px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  compareDiffFilter === 'CAMBIO_PUNTUALIDAD'
                    ? 'bg-amber-700 text-white'
                    : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                Puntualidad ({countChangedPunctuality})
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar alumno o DNI"
                value={compareSearchQuery}
                onChange={(e) => setCompareSearchQuery(e.target.value)}
                className="w-full pl-10 pr-10 py-3 text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-burgundy-700"
              />
              {compareSearchQuery && (
                <button
                  type="button"
                  onClick={() => setCompareSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {filteredComparison.length === 0 ? (
            <div className="py-10 text-center text-slate-400 space-y-2">
              <Scale className="w-8 h-8 mx-auto" />
              <p className="text-sm text-slate-600">Sin alumnos para este filtro.</p>
            </div>
          ) : (
            <>
              {/* Móvil: tarjetas */}
              <ul className="md:hidden divide-y divide-slate-100">
                {filteredComparison.map((item) => (
                  <li key={item.dni} className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.gradeOrClass} · DNI {item.dni}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${item.badgeClass}`}
                      >
                        {item.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        <span className="text-slate-500 block">Día 1 ({compareDateA})</span>
                        {item.recordA ? (
                          <span className="font-bold text-slate-900">
                            {statusLabel(item.recordA.status)} · {item.recordA.time}
                          </span>
                        ) : (
                          <span className="text-slate-400">Sin registro</span>
                        )}
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        <span className="text-slate-500 block">Día 2 ({compareDateB})</span>
                        {item.recordB ? (
                          <span className="font-bold text-slate-900">
                            {statusLabel(item.recordB.status)} · {item.recordB.time}
                          </span>
                        ) : (
                          <span className="text-rose-700 font-bold">Sin registro</span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Escritorio: tabla */}
              <div className="hidden md:block overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="text-xs font-bold text-slate-500 border-b border-slate-200 bg-white sticky top-0">
                    <tr>
                      <th className="py-3 px-3">Estudiante</th>
                      <th className="py-3 px-3">Aula</th>
                      <th className="py-3 px-3">Día 1 ({compareDateA})</th>
                      <th className="py-3 px-3">Día 2 ({compareDateB})</th>
                      <th className="py-3 px-3">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredComparison.map((item) => (
                      <tr key={item.dni} className="hover:bg-slate-50">
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500 font-mono">DNI {item.dni}</p>
                        </td>
                        <td className="py-3 px-3 text-slate-700">{item.gradeOrClass}</td>
                        <td className="py-3 px-3">
                          {item.recordA ? (
                            <span className="text-sm font-semibold text-slate-800">
                              {statusLabel(item.recordA.status)}{' '}
                              <span className="font-mono text-xs text-slate-500">
                                ({item.recordA.time})
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-400">Sin registro</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {item.recordB ? (
                            <span className="text-sm font-semibold text-slate-800">
                              {statusLabel(item.recordB.status)}{' '}
                              <span className="font-mono text-xs text-slate-500">
                                ({item.recordB.time})
                              </span>
                            </span>
                          ) : (
                            <span className="text-rose-700 font-bold">Sin registro</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-full ${item.badgeClass}`}
                          >
                            {item.label}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* PESTAÑA 3: HORARIOS DE ENTRADA Y SALIDA                  */}
      {/* ======================================================== */}
      {activeTab === 'horarios' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Horarios</h2>
            <div
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${currentMode.badgeColor}`}
            >
              <currentMode.icon className="w-4 h-4 shrink-0" />
              <span>{currentMode.label}</span>
            </div>
          </div>

          {scheduleFeedback && (
            <div
              className={`p-3.5 rounded-xl text-sm font-bold flex items-center gap-2.5 ${
                scheduleFeedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'bg-rose-50 text-rose-900 border border-rose-200'
              }`}
            >
              {scheduleFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{scheduleFeedback.message}</span>
            </div>
          )}

          <form onSubmit={handleSaveSchedule} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Entrada */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-slate-900">
                  <LogIn className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-bold">Entrada</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-600">Inicio</label>
                    <input
                      type="time"
                      value={schedule.entryStart}
                      onChange={(e) => setSchedule({ ...schedule, entryStart: e.target.value })}
                      required
                      className="w-full bg-white px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-600">Puntual hasta</label>
                    <input
                      type="time"
                      value={schedule.entryEnd}
                      onChange={(e) => setSchedule({ ...schedule, entryEnd: e.target.value })}
                      required
                      className="w-full bg-white px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-600">Tardanza hasta</label>
                  <input
                    type="time"
                    value={schedule.entryTolerance}
                    onChange={(e) => setSchedule({ ...schedule, entryTolerance: e.target.value })}
                    required
                    className="w-full bg-white px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono font-bold text-slate-800 focus:outline-none focus:border-amber-600"
                  />
                </div>
              </div>

              {/* Salida */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-slate-900">
                  <LogOut className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-bold">Salida</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-600">Inicio</label>
                    <input
                      type="time"
                      value={schedule.exitStart}
                      onChange={(e) => setSchedule({ ...schedule, exitStart: e.target.value })}
                      required
                      className="w-full bg-white px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono font-bold text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-600">Fin</label>
                    <input
                      type="time"
                      value={schedule.exitEnd}
                      onChange={(e) => setSchedule({ ...schedule, exitEnd: e.target.value })}
                      required
                      className="w-full bg-white px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono font-bold text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSchedule}
                className="w-full sm:w-auto min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-5 py-3 rounded-xl transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingSchedule ? 'Guardando...' : 'Guardar horarios'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
