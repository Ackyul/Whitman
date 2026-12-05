'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWhitman } from '../../context/WhitmanContext';
import { StudentAcademyDashboard } from '../../components/StudentAcademyDashboard';
import { TeacherCoursesPanel } from '../../components/TeacherCoursesPanel';
import {
  CheckCircle2,
  Clock,
  GraduationCap,
  Trophy,
  ScanLine,
  ArrowRight,
  LogOut,
  Lock,
  Award,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Search,
  CalendarCheck,
  X,
  ArrowRightLeft,
  Scale,
  Users,
} from 'lucide-react';

export default function SecureDashboardPage() {
  const router = useRouter();
  const {
    currentUser,
    linkedStudents,
    attendance,
    students,
    grades,
    stats,
    logout,
    refreshData,
  } = useWhitman();

  // Estados para ver el tema de asistencias solo si se desea
  const [showAttendanceSection, setShowAttendanceSection] = useState(false);
  const [attendanceSubTab, setAttendanceSubTab] = useState<'hoy' | 'consulta' | 'diferencia'>('hoy');
  const [attendanceSearchQuery, setAttendanceSearchQuery] = useState('');
  const [attendanceDateMode, setAttendanceDateMode] = useState<'HOY' | 'TODAS' | 'CUSTOM'>('HOY');
  const [attendanceCustomDate, setAttendanceCustomDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Estados para la comparación de diferencia de asistencias entre días
  const [compareDateA, setCompareDateA] = useState(() => new Date().toISOString().split('T')[0]);
  const [compareDateB, setCompareDateB] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });
  const [compareDiffFilter, setCompareDiffFilter] = useState<'TODOS' | 'SOLO_DIFERENCIAS' | 'FALTARON_B' | 'NUEVOS_B' | 'CAMBIO_PUNTUALIDAD'>('TODOS');
  const [compareSearchQuery, setCompareSearchQuery] = useState('');

  // 1. PANTALLA DE BLOQUEO SI NO ESTÁ AUTENTICADO
  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-burgundy-50 text-burgundy-900 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              Inicia sesión
            </h1>
            <p className="text-sm text-slate-500">
              Ingresa con tu DNI para entrar a Aula Willman.
            </p>
          </div>

          <Link
            href="/login"
            className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm transition flex items-center justify-center gap-2"
          >
            <span>Ir a iniciar sesión</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const today = new Date().toISOString().split('T')[0];

  // 2. DASHBOARD SEGURO PARA EL PADRE DE FAMILIA
  if (currentUser.role === 'PADRE') {
    const studentsToShow = linkedStudents.length > 0 ? linkedStudents : [];

    return (
      <div className="space-y-4 max-w-4xl mx-auto">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">
          Resumen del estudiante
        </h1>

        {studentsToShow.length > 0 ? (
          <div className="space-y-4">
            {studentsToShow.map((student) => {
              const studentAttendance = attendance.filter((a) => a.userId === student.id || a.userDni === student.dni);
              const todayRecord = studentAttendance.find((a) => a.date === today);
              const childGrades = grades.filter((g) => g.userId === student.id || g.userDni === student.dni);
              const childAverage =
                childGrades.length > 0
                  ? (childGrades.reduce((acc, curr) => acc + curr.score, 0) / childGrades.length).toFixed(1)
                  : null;

              return (
                <div
                  key={student.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
                >
                  {/* Cabecera del hijo */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="min-w-0">
                      <h2 className="text-lg font-black text-slate-900 truncate">{student.name}</h2>
                      <p className="text-xs text-slate-500">
                        {student.gradeOrClass} • {student.level}
                      </p>
                    </div>
                    {childAverage && (
                      <div className="inline-flex items-center gap-2 bg-lionGold-50 border border-lionGold-200 px-3 py-1.5 rounded-xl self-start sm:self-auto shrink-0">
                        <span className="text-xs font-semibold text-lionGold-800">Promedio</span>
                        <span className="text-sm font-black text-burgundy-950">{childAverage} / 20</span>
                      </div>
                    )}
                  </div>

                  {/* Asistencia de hoy */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          todayRecord
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {todayRecord ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-500">Ingreso hoy</p>
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {todayRecord ? `${todayRecord.status} (${todayRecord.time})` : 'Aún no ingresa'}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          todayRecord?.exitTime
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {todayRecord?.exitTime ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-500">Salida hoy</p>
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {todayRecord?.exitTime
                            ? `Retiro ${todayRecord.exitTime}`
                            : todayRecord
                            ? 'En clases'
                            : 'Pendiente'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Notas + acción */}
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-burgundy-100 text-burgundy-900 flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {childGrades.length > 0
                            ? `${childGrades.length} ${childGrades.length === 1 ? 'evaluación' : 'evaluaciones'}`
                            : 'Sin notas aún'}
                        </p>
                        {childGrades.length > 0 && (
                          <p className="text-xs text-slate-500 truncate">
                            Última: {childGrades[0].title} ({childGrades[0].score}/20)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                      <Link
                        href="/asistencia"
                        className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm transition flex items-center justify-center gap-1.5"
                      >
                        <span>Asistencias</span>
                      </Link>
                      <Link
                        href="/notas"
                        className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm transition flex items-center justify-center gap-1.5"
                      >
                        <span>Ver notas</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600">
              No hay estudiantes vinculados a tu cuenta.
            </p>
          </div>
        )}
      </div>
    );
  }

  // 3. DASHBOARD SEGURO PARA EL ALUMNO (ACADEMIA WHITMAN)
  if (currentUser.role === 'ALUMNO') {
    return (
      <StudentAcademyDashboard
        currentUser={currentUser}
        attendance={attendance}
        grades={grades}
        today={today}
      />
    );
  }

  // 4. DASHBOARD SEGURO PARA DOCENTES Y DIRECCIÓN
  const MONTH_NAMES_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const todayObj = new Date();
  const todayStr = todayObj.toISOString().split('T')[0];
  const currentMonthName = MONTH_NAMES_ES[todayObj.getMonth()];
  const todayFormattedText = `${todayObj.getDate()} de ${currentMonthName} de ${todayObj.getFullYear()}`;
  const allRecordedDates = Array.from(new Set(attendance.map((a) => a.date))).sort();

  const previousRecordDate = (() => {
    const datesBeforeToday = allRecordedDates.filter((d) => d < todayStr);
    if (datesBeforeToday.length > 0) {
      return datesBeforeToday[datesBeforeToday.length - 1];
    }
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  })();

  const todayRecords = attendance.filter((a) => a.date === todayStr);
  const prevDayRecords = attendance.filter((a) => a.date === previousRecordDate);

  // Métricas del día actual
  const todayPresent = todayRecords.filter((a) => a.status === 'PRESENTE').length;
  const todayLate = todayRecords.filter((a) => a.status === 'TARDANZA').length;
  const todayTotal = todayRecords.length;
  const todayRate = stats?.todayAttendance.attendanceRate ?? (todayTotal > 0 ? Number(((todayTotal / 1000) * 100).toFixed(1)) : 0);

  // Métricas del día previo para cálculo de diferencias
  const prevPresent = prevDayRecords.filter((a) => a.status === 'PRESENTE').length;
  const prevLate = prevDayRecords.filter((a) => a.status === 'TARDANZA').length;
  const prevTotal = prevDayRecords.length;
  const prevRate = prevTotal > 0 ? Number(((prevTotal / 1000) * 100).toFixed(1)) : 0;

  const deltaPresent = todayPresent - prevPresent;
  const deltaLate = todayLate - prevLate;
  const deltaTotal = todayTotal - prevTotal;
  const deltaRate = Number((todayRate - prevRate).toFixed(1));

  // Comparativa detallada entre Fecha A y Fecha B
  const recordsCompareA = attendance.filter((a) => a.date === compareDateA);
  const recordsCompareB = attendance.filter((a) => a.date === compareDateB);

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
  const allCompareDnis = Array.from(new Set([...Array.from(studentMapA.keys()), ...Array.from(studentMapB.keys())]));

  interface StudentDayDiff {
    dni: string;
    name: string;
    gradeOrClass: string;
    level: string;
    recordA?: (typeof recordsCompareA)[0];
    recordB?: (typeof recordsCompareB)[0];
    type: 'IGUAL' | 'FALTO_EN_B' | 'NUEVO_EN_B' | 'MEJORO_A_PUNTUAL' | 'PASO_A_TARDANZA' | 'OTRO_CAMBIO';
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
        label: `Faltó en Día 2 (${compareDateB})`,
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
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
        label: `Asistió solo en Día 2 (${compareDateB})`,
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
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
          label: `Mantuvo ${recA.status}`,
          badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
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
          label: 'Mejoró a Puntual',
          badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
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
          label: 'Pasó a Tardanza',
          badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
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
        label: `${recA.status} ➔ ${recB.status}`,
        badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
      };
    }

    return {
      dni,
      name,
      gradeOrClass,
      level,
      type: 'IGUAL',
      label: 'Sin cambios',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  });

  const filteredComparison = comparisonItems.filter((item) => {
    if (compareDiffFilter === 'SOLO_DIFERENCIAS' && item.type === 'IGUAL') return false;
    if (compareDiffFilter === 'FALTARON_B' && item.type !== 'FALTO_EN_B') return false;
    if (compareDiffFilter === 'NUEVOS_B' && item.type !== 'NUEVO_EN_B') return false;
    if (compareDiffFilter === 'CAMBIO_PUNTUALIDAD' && item.type !== 'MEJORO_A_PUNTUAL' && item.type !== 'PASO_A_TARDANZA') return false;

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
  const countChangedPunctuality = comparisonItems.filter((i) => i.type === 'MEJORO_A_PUNTUAL' || i.type === 'PASO_A_TARDANZA').length;
  const countDifferencesTotal = comparisonItems.filter((i) => i.type !== 'IGUAL').length;

  const filteredAttendance = attendance.filter((a) => {
    if (attendanceDateMode === 'HOY' && a.date !== todayStr) return false;
    if (attendanceDateMode === 'CUSTOM' && a.date !== attendanceCustomDate) return false;

    if (attendanceSearchQuery.trim()) {
      const q = attendanceSearchQuery.toLowerCase().trim();
      const matchName = a.userName?.toLowerCase().includes(q);
      const matchDni = a.userDni?.includes(q);
      const matchClass = a.gradeOrClass?.toLowerCase().includes(q);
      if (!matchName && !matchDni && !matchClass) return false;
    }
    return true;
  });

  const topGrades = [...grades].sort((a, b) => b.score - a.score).slice(0, 6);

  // La garita solo es visible para Auxiliares, Jefe de Normas o Dirección
  const canAccessGarita =
    currentUser.role === 'ADMIN' ||
    (currentUser.role === 'DOCENTE' &&
      (currentUser.hierarchy === 'JEFE_NORMAS' ||
        currentUser.hierarchy === 'AUXILIAR' ||
        currentUser.hierarchy === 'DIRECTOR' ||
        /auxiliar|normas|director/i.test(currentUser.hierarchyTitle || '')));

  // Asistencias en personal: solo Coordinador, Secretaría, Auxiliar, Jefe de Normas o Director/Admin (NO profesores)
  const canAccessAsistencia =
    currentUser.role === 'ADMIN' ||
    (currentUser.role === 'DOCENTE' &&
      (currentUser.hierarchy === 'DIRECTOR' ||
        currentUser.hierarchy === 'COORDINADOR' ||
        currentUser.hierarchy === 'SECRETARIO' ||
        currentUser.hierarchy === 'AUXILIAR' ||
        currentUser.hierarchy === 'JEFE_NORMAS' ||
        /secretar|coordinad|auxiliar|normas|director/i.test(currentUser.hierarchyTitle || '')));

  // Gestión: Director, Secretaría o correos autorizados
  const canAccessGestion =
    currentUser.role === 'ADMIN' ||
    currentUser.hierarchy === 'DIRECTOR' ||
    currentUser.hierarchy === 'SECRETARIO' ||
    /secretar/i.test(currentUser.hierarchyTitle || '');

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* Cabecera limpia Docente / Dirección */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 truncate">
            Hola, {currentUser.name}
          </h1>
          <p className="text-sm text-slate-500">
            {currentUser.hierarchyTitle || 'Docente'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            router.push('/login');
          }}
          className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm transition flex items-center justify-center gap-2 self-start sm:self-auto shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar sesión</span>
        </button>
      </div>

      {/* Mis Cursos (Actividades, materiales y notas rápidas) */}
      <TeacherCoursesPanel
        currentUser={currentUser}
        students={students}
        onRefresh={refreshData}
      />

      {/* Accesos directos principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/notas"
          className="bg-white rounded-2xl border border-slate-200 hover:border-burgundy-300 p-4 sm:p-5 flex items-center justify-between gap-3 transition group min-h-[88px]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-burgundy-900 text-white flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 group-hover:text-burgundy-900 transition">
                Subir notas
              </h2>
              <p className="text-xs text-slate-500 truncate">Cursos y evaluaciones</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-burgundy-900 shrink-0" />
        </Link>

        {canAccessAsistencia && (
          <Link
            href="/asistencia"
            className="bg-white rounded-2xl border border-slate-200 hover:border-burgundy-300 p-4 sm:p-5 flex items-center justify-between gap-3 transition group min-h-[88px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 group-hover:text-burgundy-900 transition">
                  Asistencias
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  {todayRecords.length} {todayRecords.length === 1 ? 'registro hoy' : 'registros hoy'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-burgundy-900 shrink-0" />
          </Link>
        )}

        {canAccessGestion && (
          <Link
            href="/gestion"
            className="bg-white rounded-2xl border border-slate-200 hover:border-burgundy-300 p-4 sm:p-5 flex items-center justify-between gap-3 transition group min-h-[88px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-lionGold-100 text-burgundy-950 border border-lionGold-300 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 group-hover:text-burgundy-900 transition">
                  Gestión
                </h2>
                <p className="text-xs text-slate-500 truncate">Alumnos, aulas y cursos</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-burgundy-900 shrink-0" />
          </Link>
        )}

        {canAccessGarita && (
          <Link
            href="/garita"
            className="bg-white rounded-2xl border border-slate-200 hover:border-burgundy-300 p-4 sm:p-5 flex items-center justify-between gap-3 transition group min-h-[88px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                <ScanLine className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 group-hover:text-burgundy-900 transition">
                  Garita
                </h2>
                <p className="text-xs text-slate-500 truncate">Lector de DNI</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-burgundy-900 shrink-0" />
          </Link>
        )}
      </div>

      {/* Módulo desplegable de asistencias rápidas (solo Coordinador, Secretario, Jefe de Normas o Dirección) */}
      {canAccessAsistencia && (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAttendanceSection(!showAttendanceSection)}
          className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-slate-50 transition text-left cursor-pointer min-h-[68px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <CalendarCheck className="w-5 h-5 text-burgundy-900 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                Consulta rápida de asistencias
              </h2>
              <p className="text-xs text-slate-500">
                {todayRecords.length} registrados hoy • {todayFormattedText}
              </p>
            </div>
          </div>

          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            {showAttendanceSection ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </div>
        </button>

        {showAttendanceSection && (
          <div className="border-t border-slate-200 p-4 sm:p-5 bg-slate-50/50 space-y-4">
            {/* Sub-tabs (scrollable en móvil) */}
            <div className="flex overflow-x-auto gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAttendanceSubTab('hoy')}
                className={`flex-1 whitespace-nowrap min-h-11 py-2.5 px-3.5 rounded-lg text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  attendanceSubTab === 'hoy'
                    ? 'bg-burgundy-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarCheck className="w-4 h-4 shrink-0" />
                <span>Hoy ({todayRecords.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setAttendanceSubTab('consulta')}
                className={`flex-1 whitespace-nowrap min-h-11 py-2.5 px-3.5 rounded-lg text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  attendanceSubTab === 'consulta'
                    ? 'bg-burgundy-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>Consultar</span>
              </button>

              <button
                type="button"
                onClick={() => setAttendanceSubTab('diferencia')}
                className={`flex-1 whitespace-nowrap min-h-11 py-2.5 px-3.5 rounded-lg text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  attendanceSubTab === 'diferencia'
                    ? 'bg-burgundy-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Scale className="w-4 h-4 shrink-0" />
                <span>Comparar ({countDifferencesTotal})</span>
              </button>
            </div>

            {/* SUB-TAB 1: HOY */}
            {attendanceSubTab === 'hoy' && (
              <div className="space-y-4">
                {/* Resumen numérico compacto */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Puntuales</span>
                    <div className="text-2xl font-black text-emerald-700 mt-0.5">{todayPresent}</div>
                    <span className="text-xs text-slate-500">
                      {deltaPresent >= 0 ? `+${deltaPresent}` : deltaPresent} vs {previousRecordDate}
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Tardanzas</span>
                    <div className="text-2xl font-black text-amber-700 mt-0.5">{todayLate}</div>
                    <span className="text-xs text-slate-500">
                      {deltaLate >= 0 ? `+${deltaLate}` : deltaLate} vs {previousRecordDate}
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Total hoy</span>
                    <div className="text-2xl font-black text-slate-900 mt-0.5">{todayTotal}</div>
                    <span className="text-xs text-slate-500">
                      {deltaTotal >= 0 ? `+${deltaTotal}` : deltaTotal} alumnos
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Asistencia</span>
                    <div className="text-2xl font-black text-burgundy-900 mt-0.5">{todayRate}%</div>
                    <span className="text-xs text-slate-500">
                      {deltaRate >= 0 ? `+${deltaRate}%` : `${deltaRate}%`}
                    </span>
                  </div>
                </div>

                {/* Acceso rápido a comparar vs día previo */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-3.5 rounded-2xl border border-slate-200">
                  <span className="text-sm text-slate-700">
                    Día previo: <strong>{previousRecordDate}</strong> ({prevTotal} alumnos)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCompareDateA(todayStr);
                        setCompareDateB(previousRecordDate);
                        setAttendanceSubTab('diferencia');
                      }}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-2.5 text-sm transition cursor-pointer"
                    >
                      Comparar días
                    </button>
                    <Link
                      href="/asistencia"
                      className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-2.5 text-sm transition"
                    >
                      Ver módulo completo
                    </Link>
                  </div>
                </div>

                {/* Registros de hoy: tarjetas en móvil, tabla en md+ */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  {todayRecords.length > 0 ? (
                    <>
                      {/* Móvil: tarjetas */}
                      <div className="md:hidden divide-y divide-slate-100 max-h-96 overflow-y-auto">
                        {todayRecords.map((a) => (
                          <div key={a.id} className="p-4 flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-sm font-bold text-slate-900 truncate">{a.userName}</p>
                              <p className="text-xs text-slate-500 truncate">
                                {a.gradeOrClass} • DNI {a.userDni}
                              </p>
                              <p className="text-xs font-mono text-slate-600">
                                Ingreso: {a.time} • Salida: {a.exitTime || 'Pendiente'}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                                a.status === 'PRESENTE'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : a.status === 'TARDANZA'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {a.status}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Desktop: tabla */}
                      <div className="hidden md:block max-h-80 overflow-y-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 text-slate-600 font-bold text-xs border-b border-slate-200 sticky top-0">
                            <tr>
                              <th className="py-3 px-4">Estudiante</th>
                              <th className="py-3 px-4">Aula</th>
                              <th className="py-3 px-4">Ingreso</th>
                              <th className="py-3 px-4">Salida</th>
                              <th className="py-3 px-4">Método</th>
                              <th className="py-3 px-4">Estado</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {todayRecords.map((a) => (
                              <tr key={a.id} className="hover:bg-slate-50 transition">
                                <td className="py-3 px-4">
                                  <p className="font-bold text-slate-900">{a.userName}</p>
                                  <p className="text-xs text-slate-500 font-mono">{a.userDni}</p>
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600">{a.gradeOrClass}</td>
                                <td className="py-3 px-4 font-mono text-emerald-700 font-semibold">{a.time}</td>
                                <td className="py-3 px-4 font-mono text-slate-600">
                                  {a.exitTime || <span className="text-slate-400">Pendiente</span>}
                                </td>
                                <td className="py-3 px-4 text-xs font-mono text-slate-500">{a.method}</td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                      a.status === 'PRESENTE'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : a.status === 'TARDANZA'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {a.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className="p-8 text-center space-y-2">
                      <Clock className="w-8 h-8 mx-auto text-slate-300" />
                      <p className="text-sm font-medium text-slate-600">
                        Sin ingresos registrados hoy.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 2: CONSULTAR */}
            {attendanceSubTab === 'consulta' && (
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                {/* Controles de filtro */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-6 flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setAttendanceDateMode('HOY')}
                      className={`min-h-11 px-3 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
                        attendanceDateMode === 'HOY'
                          ? 'bg-burgundy-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Hoy
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendanceDateMode('TODAS')}
                      className={`min-h-11 px-3 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
                        attendanceDateMode === 'TODAS'
                          ? 'bg-burgundy-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Historial
                    </button>
                    <input
                      type="date"
                      value={attendanceCustomDate}
                      onChange={(e) => {
                        setAttendanceCustomDate(e.target.value);
                        setAttendanceDateMode('CUSTOM');
                      }}
                      className={`flex-1 min-w-0 px-3 py-2.5 rounded-lg text-base sm:text-sm font-mono font-semibold border transition ${
                        attendanceDateMode === 'CUSTOM'
                          ? 'bg-burgundy-900 text-white border-burgundy-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    />
                  </div>

                  <div className="md:col-span-6 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Buscar por nombre o DNI..."
                      value={attendanceSearchQuery}
                      onChange={(e) => setAttendanceSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-10 py-3 text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-burgundy-700"
                    />
                    {attendanceSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setAttendanceSearchQuery('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {filteredAttendance.length} {filteredAttendance.length === 1 ? 'registro' : 'registros'}
                  </span>
                  {(attendanceSearchQuery || attendanceDateMode !== 'HOY') && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttendanceSearchQuery('');
                        setAttendanceDateMode('HOY');
                      }}
                      className="text-burgundy-800 font-bold hover:underline cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>

                {/* Resultados: tarjetas en móvil, tabla en md+ */}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  {filteredAttendance.length > 0 ? (
                    <>
                      <div className="md:hidden divide-y divide-slate-100 max-h-96 overflow-y-auto">
                        {filteredAttendance.slice(0, 50).map((a) => (
                          <div key={a.id} className="p-3.5 flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-sm font-bold text-slate-900 truncate">{a.userName}</p>
                              <p className="text-xs text-slate-500">
                                {a.date} • {a.gradeOrClass}
                              </p>
                              <p className="text-xs font-mono text-slate-600">
                                {a.time} — {a.exitTime || 'Pendiente'}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                                a.status === 'PRESENTE'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : a.status === 'TARDANZA'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {a.status}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="hidden md:block max-h-80 overflow-y-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 text-slate-600 font-bold text-xs border-b border-slate-200 sticky top-0">
                            <tr>
                              <th className="py-3 px-4">Estudiante</th>
                              <th className="py-3 px-4">Fecha</th>
                              <th className="py-3 px-4">Aula</th>
                              <th className="py-3 px-4">Ingreso</th>
                              <th className="py-3 px-4">Salida</th>
                              <th className="py-3 px-4">Estado</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {filteredAttendance.slice(0, 50).map((a) => (
                              <tr key={a.id} className="hover:bg-slate-50 transition">
                                <td className="py-2.5 px-4">
                                  <p className="font-bold text-slate-900">{a.userName}</p>
                                  <p className="text-xs text-slate-500 font-mono">{a.userDni}</p>
                                </td>
                                <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{a.date}</td>
                                <td className="py-2.5 px-4 text-xs text-slate-600">{a.gradeOrClass}</td>
                                <td className="py-2.5 px-4 font-mono text-emerald-700 font-semibold">{a.time}</td>
                                <td className="py-2.5 px-4 font-mono text-slate-600">
                                  {a.exitTime || <span className="text-slate-400">Pendiente</span>}
                                </td>
                                <td className="py-2.5 px-4">
                                  <span
                                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                      a.status === 'PRESENTE'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : a.status === 'TARDANZA'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {a.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className="p-8 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        No se encontraron registros.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 3: COMPARAR DÍAS */}
            {attendanceSubTab === 'diferencia' && (
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                {/* Selector de fechas */}
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                  <div className="flex-1 bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                    <label className="block text-xs font-semibold text-slate-500">
                      Día 1 ({totalA} alumnos)
                    </label>
                    <input
                      type="date"
                      value={compareDateA}
                      onChange={(e) => setCompareDateA(e.target.value)}
                      className="w-full font-mono text-base sm:text-sm font-semibold px-3.5 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-burgundy-700"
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
                    className="min-h-11 min-w-11 p-3 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition flex items-center justify-center self-center shrink-0 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4" />
                  </button>

                  <div className="flex-1 bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                    <label className="block text-xs font-semibold text-slate-500">
                      Día 2 ({totalB} alumnos)
                    </label>
                    <input
                      type="date"
                      value={compareDateB}
                      onChange={(e) => setCompareDateB(e.target.value)}
                      className="w-full font-mono text-base sm:text-sm font-semibold px-3.5 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-burgundy-700"
                    />
                  </div>
                </div>

                {/* Resumen de diferencias */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Ingresos</span>
                    <div
                      className={`text-2xl font-black mt-0.5 ${
                        diffTotalAB > 0 ? 'text-emerald-700' : diffTotalAB < 0 ? 'text-rose-700' : 'text-slate-800'
                      }`}
                    >
                      {diffTotalAB > 0 ? `+${diffTotalAB}` : diffTotalAB}
                    </div>
                    <span className="text-xs text-slate-500">{totalA} vs {totalB}</span>
                  </div>

                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Puntuales</span>
                    <div
                      className={`text-2xl font-black mt-0.5 ${
                        diffPresentAB > 0 ? 'text-emerald-700' : diffPresentAB < 0 ? 'text-rose-700' : 'text-slate-800'
                      }`}
                    >
                      {diffPresentAB > 0 ? `+${diffPresentAB}` : diffPresentAB}
                    </div>
                    <span className="text-xs text-slate-500">{presentA} vs {presentB}</span>
                  </div>

                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Tardanzas</span>
                    <div
                      className={`text-2xl font-black mt-0.5 ${
                        diffLateAB < 0 ? 'text-emerald-700' : diffLateAB > 0 ? 'text-amber-700' : 'text-slate-800'
                      }`}
                    >
                      {diffLateAB > 0 ? `+${diffLateAB}` : diffLateAB}
                    </div>
                    <span className="text-xs text-slate-500">{lateA} vs {lateB}</span>
                  </div>

                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-500">Con cambios</span>
                    <div className="text-2xl font-black text-burgundy-900 mt-0.5">{countDifferencesTotal}</div>
                    <span className="text-xs text-slate-500">
                      {countAbsentB} faltaron • {countNewB} nuevos
                    </span>
                  </div>
                </div>

                {/* Filtros (scroll horizontal en móvil) y buscador */}
                <div className="space-y-3">
                  <div className="flex overflow-x-auto gap-2 pb-1">
                    <button
                      type="button"
                      onClick={() => setCompareDiffFilter('TODOS')}
                      className={`whitespace-nowrap min-h-11 px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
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
                      className={`whitespace-nowrap min-h-11 px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                        compareDiffFilter === 'SOLO_DIFERENCIAS'
                          ? 'bg-burgundy-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Diferencias ({countDifferencesTotal})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareDiffFilter('FALTARON_B')}
                      className={`whitespace-nowrap min-h-11 px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                        compareDiffFilter === 'FALTARON_B'
                          ? 'bg-rose-700 text-white'
                          : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
                      }`}
                    >
                      Faltaron Día 2 ({countAbsentB})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareDiffFilter('NUEVOS_B')}
                      className={`whitespace-nowrap min-h-11 px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                        compareDiffFilter === 'NUEVOS_B'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      Solo Día 2 ({countNewB})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareDiffFilter('CAMBIO_PUNTUALIDAD')}
                      className={`whitespace-nowrap min-h-11 px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                        compareDiffFilter === 'CAMBIO_PUNTUALIDAD'
                          ? 'bg-amber-700 text-white'
                          : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      Puntualidad ({countChangedPunctuality})
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Buscar por nombre o DNI..."
                      value={compareSearchQuery}
                      onChange={(e) => setCompareSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-10 py-3 text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-burgundy-700"
                    />
                    {compareSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCompareSearchQuery('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Lista comparativa: tarjetas en móvil, tabla en md+ */}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  {filteredComparison.length > 0 ? (
                    <>
                      <div className="md:hidden divide-y divide-slate-100 max-h-96 overflow-y-auto">
                        {filteredComparison.map((item) => (
                          <div key={item.dni} className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                                <p className="text-xs text-slate-500">{item.gradeOrClass} • {item.dni}</p>
                              </div>
                              <span className={`text-xs font-bold px-2 py-0.5 rounded-full border shrink-0 ${item.badgeClass}`}>
                                {item.label}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="bg-slate-50 rounded-lg p-2">
                                <span className="text-slate-500 block">Día 1</span>
                                <span className="font-semibold text-slate-800">
                                  {item.recordA ? `${item.recordA.status} (${item.recordA.time})` : 'No registró'}
                                </span>
                              </div>
                              <div className="bg-slate-50 rounded-lg p-2">
                                <span className="text-slate-500 block">Día 2</span>
                                <span className="font-semibold text-slate-800">
                                  {item.recordB ? `${item.recordB.status} (${item.recordB.time})` : 'No registró'}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="hidden md:block max-h-80 overflow-y-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 text-slate-600 font-bold text-xs border-b border-slate-200 sticky top-0">
                            <tr>
                              <th className="py-3 px-4">Estudiante</th>
                              <th className="py-3 px-4">Aula</th>
                              <th className="py-3 px-4">Día 1 ({compareDateA})</th>
                              <th className="py-3 px-4">Día 2 ({compareDateB})</th>
                              <th className="py-3 px-4">Diferencia</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {filteredComparison.map((item) => (
                              <tr key={item.dni} className="hover:bg-slate-50 transition">
                                <td className="py-2.5 px-4">
                                  <p className="font-bold text-slate-900">{item.name}</p>
                                  <p className="text-xs text-slate-500 font-mono">{item.dni}</p>
                                </td>
                                <td className="py-2.5 px-4 text-xs text-slate-600">{item.gradeOrClass}</td>
                                <td className="py-2.5 px-4 text-xs">
                                  {item.recordA ? (
                                    <span>
                                      <strong>{item.recordA.status}</strong> ({item.recordA.time})
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">No registró</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4 text-xs">
                                  {item.recordB ? (
                                    <span>
                                      <strong>{item.recordB.status}</strong> ({item.recordB.time})
                                    </span>
                                  ) : (
                                    <span className="text-rose-600 font-semibold">No registró</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4">
                                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${item.badgeClass}`}>
                                    {item.label}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className="p-8 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        Sin alumnos para el filtro seleccionado.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Mejores puntajes */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-lionGold-500 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">Mejores puntajes</h2>
          </div>
          <Link href="/notas" className="text-sm text-burgundy-900 font-bold hover:underline">
            Ver notas
          </Link>
        </div>

        {topGrades.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {topGrades.map((g, idx) => (
              <div
                key={g.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">
                    #{idx + 1} {g.userName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {g.course} • {g.title}
                  </p>
                </div>
                <span className="text-sm font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg shrink-0">
                  {g.score.toFixed(1)} / 20
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center space-y-2">
            <Trophy className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">Sin evaluaciones registradas aún.</p>
          </div>
        )}
      </div>
    </div>
  );
}


