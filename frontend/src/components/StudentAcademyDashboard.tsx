'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { User, GradeRecord, AttendanceRecord, Course } from '../types';
import { fetchCoursesApi, fetchSessionsApi } from '../lib/api';
import { StudentCardModal } from './StudentCardModal';
import {
  BookOpen,
  Award,
  ChevronRight,
  X,
  Calendar,
  Layers,
  FileText,
  Download,
} from 'lucide-react';

interface Props {
  currentUser: User;
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  today: string;
}

export const StudentAcademyDashboard: React.FC<Props> = ({
  currentUser,
  grades,
}) => {
  // Modal de Carnet Estudiantil
  const [showCardModal, setShowCardModal] = useState(false);

  // Extraer ciclo asignado al alumno desde su perfil
  const gradeOrClassRaw = currentUser.gradeOrClass || 'Academia - Sin Asignar';
  const cycleName = gradeOrClassRaw.includes(' - ')
    ? gradeOrClassRaw.split(' - ')[0].trim()
    : gradeOrClassRaw;

  // Calificaciones reales del alumno desde la base de datos
  const studentGrades = useMemo(() => {
    return grades.filter(
      (g) => g.userId === currentUser.id || g.userDni === currentUser.dni
    );
  }, [grades, currentUser]);

  // Cursos reales cargados desde la base de datos para este ciclo/grado
  const [coursesList, setCoursesList] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  // Modal para ver detalle de un curso específico
  const [selectedCourse, setSelectedCourse] = useState<{
    id: string;
    code: string;
    subject: string;
    teacher: string;
  } | null>(null);

  // Sesiones de clase del curso seleccionado
  const [courseSessions, setCourseSessions] = useState<any[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [courseDetailTab, setCourseDetailTab] = useState<'sesiones' | 'notas'>('sesiones');

  // Cargar cursos desde Neon PostgreSQL para el grado/ciclo asignado
  useEffect(() => {
    let isMounted = true;
    async function loadStudentCourses() {
      setLoadingCourses(true);
      try {
        const dbCourses = await fetchCoursesApi(cycleName);
        if (isMounted) {
          if (dbCourses && dbCourses.length > 0) {
            setCoursesList(dbCourses);
          } else {
            const allCourses = await fetchCoursesApi();
            const filtered = (allCourses || []).filter(
              (c) =>
                c.gradeName.toLowerCase().trim() === cycleName.toLowerCase().trim() ||
                cycleName.toLowerCase().includes(c.gradeName.toLowerCase().trim())
            );
            setCoursesList(filtered);
          }
        }
      } catch (err) {
        console.warn('Error al obtener cursos del alumno:', err);
      } finally {
        if (isMounted) setLoadingCourses(false);
      }
    }

    loadStudentCourses();
    return () => {
      isMounted = false;
    };
  }, [cycleName]);

  // Cargar sesiones cuando se abre un curso
  useEffect(() => {
    if (!selectedCourse) {
      setCourseSessions([]);
      return;
    }
    let isMounted = true;
    setLoadingSessions(true);
    fetchSessionsApi(selectedCourse.subject, cycleName)
      .then((data) => {
        if (isMounted) {
          setCourseSessions(data || []);
        }
      })
      .catch((err) => {
        console.warn('Error cargando sesiones:', err);
      })
      .finally(() => {
        if (isMounted) setLoadingSessions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCourse, cycleName]);

  // Desglosar código y asignatura de los cursos reales
  const displayCourses = useMemo(() => {
    return coursesList.map((c, idx) => {
      const full = c.courseName || '';
      let code = '';
      let subject = full;

      const parenMatch = full.match(/^(.*?)\s*\((.*?)\)$/);
      if (parenMatch) {
        code = parenMatch[1].trim();
        subject = parenMatch[2].trim();
      } else if (full.includes(' - ')) {
        const parts = full.split(' - ');
        code = parts[0].trim();
        subject = parts[1].trim();
      } else {
        code = `C-${idx + 1}`;
        subject = full;
      }

      return {
        id: c.id,
        code,
        subject,
        teacher: c.teacherName || 'Sin docente asignado',
      };
    });
  }, [coursesList]);

  // Notas vinculadas al curso seleccionado
  const selectedCourseGrades = useMemo(() => {
    if (!selectedCourse) return [];
    const subjNorm = selectedCourse.subject.toLowerCase().trim();
    const codeNorm = selectedCourse.code.toLowerCase().trim();
    return studentGrades.filter((g) => {
      const cNorm = (g.course || '').toLowerCase().trim();
      return cNorm.includes(subjNorm) || subjNorm.includes(cNorm) || cNorm.includes(codeNorm);
    });
  }, [selectedCourse, studentGrades]);

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-8">
      {/* ========================================================================= */}
      {/* 1. CABECERA LIMPIA: SOLO SALUDO CON EL NOMBRE DEL ESTUDIANTE              */}
      {/* ========================================================================= */}
      <div className="bg-gradient-to-r from-burgundy-950 via-burgundy-900 to-burgundy-850 text-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-md border border-lionGold-500/30">
        <h1 className="text-xl sm:text-2xl font-black font-serif text-white tracking-wide">
          ¡Hola León, {currentUser.name}!
        </h1>
      </div>

      {/* ========================================================================= */}
      {/* 2. EN EL INICIO SOLO HABRÁ LOS CURSOS                                     */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-black font-serif text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-burgundy-900" />
              <span>Mis Cursos Registrados</span>
            </h2>
            <p className="text-xs text-slate-500">
              Asignaturas oficiales para {cycleName}. Haz clic en un curso para ver sus sesiones, temas y notas.
            </p>
          </div>
          <span className="text-xs font-bold font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
            {displayCourses.length} materias
          </span>
        </div>

        {loadingCourses ? (
          <div className="py-12 text-center text-xs text-slate-400 space-y-2">
            <div className="animate-spin w-6 h-6 border-2 border-burgundy-800 border-t-transparent rounded-full mx-auto" />
            <p>Consultando cursos asignados en la base de datos...</p>
          </div>
        ) : displayCourses.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-bold text-sm text-slate-800">
              Aún no tienes cursos asignados
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Tus cursos aparecerán aquí una vez que la dirección o coordinación los registre para <strong className="text-slate-700">{cycleName}</strong> desde la consola de gestión académica.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {displayCourses.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  setSelectedCourse(c);
                  setCourseDetailTab('sesiones');
                }}
                className="bg-slate-50 hover:bg-white rounded-2xl p-4 border border-slate-200 hover:border-burgundy-300 hover:shadow-sm transition cursor-pointer flex flex-col justify-between space-y-3 group"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black bg-burgundy-900 text-white px-2 py-0.5 rounded-lg shadow-2xs">
                      {c.code}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium">Oficial</span>
                  </div>

                  <h3 className="text-sm font-black text-slate-900 group-hover:text-burgundy-950 transition line-clamp-1">
                    {c.subject}
                  </h3>

                  <p className="text-xs text-slate-600 font-medium truncate">
                    {c.teacher}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-400">Ver sesiones & notas</span>
                  <span className="inline-flex items-center gap-1 text-burgundy-900 font-bold group-hover:translate-x-0.5 transition-transform">
                    <span>Abrir</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. MODAL DETALLE DE UN CURSO (SESIONES Y NOTAS DEL CURSO)                 */}
      {/* ========================================================================= */}
      {selectedCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95">
            {/* Header del Curso */}
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-gradient-to-r from-slate-900 via-burgundy-950 to-burgundy-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-black bg-lionGold-500 text-burgundy-950 px-2 py-1 rounded-lg">
                  {selectedCourse.code}
                </span>
                <div>
                  <h3 className="font-serif font-black text-base sm:text-lg text-white">
                    {selectedCourse.subject}
                  </h3>
                  <p className="text-xs text-slate-300">
                    Docente: {selectedCourse.teacher}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Pestañas internas del curso: Sesiones vs Notas */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-4 pt-2 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCourseDetailTab('sesiones')}
                className={`py-2 px-3 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  courseDetailTab === 'sesiones'
                    ? 'border-burgundy-900 text-burgundy-950'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Sesiones ({courseSessions.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setCourseDetailTab('notas')}
                className={`py-2 px-3 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  courseDetailTab === 'notas'
                    ? 'border-burgundy-900 text-burgundy-950'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>Notas del Curso ({selectedCourseGrades.length})</span>
              </button>
            </div>

            {/* Contenido: Sesiones o Notas */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {courseDetailTab === 'sesiones' && (
                <>
                  {loadingSessions ? (
                    <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                      <div className="animate-spin w-6 h-6 border-2 border-burgundy-800 border-t-transparent rounded-full mx-auto" />
                      <p>Consultando sesiones y materiales...</p>
                    </div>
                  ) : courseSessions.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                      <h4 className="font-bold text-xs sm:text-sm text-slate-700">
                        El profesor aún no ha publicado sesiones o materiales
                      </h4>
                      <p className="text-[11px] sm:text-xs text-slate-400 max-w-xs mx-auto">
                        Las guías de clase, separatas y boletines que suba {selectedCourse.teacher} aparecerán en esta sección.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {courseSessions.map((sess) => (
                        <div
                          key={sess.id}
                          className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2 hover:bg-white transition"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-black bg-burgundy-900 text-white px-2 py-0.5 rounded">
                              Sesión #{sess.sessionNumber}
                            </span>
                            {sess.date && (
                              <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                <span>{sess.date}</span>
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-sm text-slate-900">
                            {sess.title}
                          </h4>

                          {sess.topic && (
                            <p className="text-xs text-slate-600">
                              {sess.topic}
                            </p>
                          )}

                          {sess.homework && (
                            <div className="bg-amber-50 border border-amber-200 rounded-xl p-2 text-xs text-amber-900">
                              <strong>Tarea / Actividad:</strong> {sess.homework}
                            </div>
                          )}

                          {sess.materials && Array.isArray(sess.materials) && sess.materials.length > 0 && (
                            <div className="pt-1.5 flex flex-wrap gap-2">
                              {sess.materials.map((mat: any, mIdx: number) => (
                                <a
                                  key={mIdx}
                                  href={mat.url || '#'}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-burgundy-900 hover:bg-burgundy-50 transition"
                                >
                                  <Download className="w-3 h-3 text-burgundy-800" />
                                  <span>{mat.title || `Material ${mIdx + 1}`}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {courseDetailTab === 'notas' && (
                <>
                  {selectedCourseGrades.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                      <Award className="w-8 h-8 text-slate-300 mx-auto" />
                      <h4 className="font-bold text-xs sm:text-sm text-slate-700">
                        Sin calificaciones registradas para este curso
                      </h4>
                      <p className="text-[11px] sm:text-xs text-slate-400 max-w-xs mx-auto">
                        Cuando el docente registre una práctica o examen de este curso, la verás aquí.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedCourseGrades.map((gr) => (
                        <div
                          key={gr.id}
                          className="bg-slate-50 rounded-2xl p-3 border border-slate-200 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold uppercase bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-600">
                                {gr.evaluationType}
                              </span>
                              <span className="text-[11px] text-slate-400">{gr.date}</span>
                            </div>
                            <h5 className="font-bold text-xs sm:text-sm text-slate-900 mt-0.5">
                              {gr.title}
                            </h5>
                            {gr.feedback && (
                              <p className="text-xs text-slate-500 italic mt-0.5">"{gr.feedback}"</p>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`text-sm font-black px-2 py-0.5 rounded-lg border ${
                                gr.score >= 14
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : gr.score >= 11
                                  ? 'bg-amber-100 text-amber-800 border-amber-300'
                                  : 'bg-rose-100 text-rose-800 border-rose-300'
                              }`}
                            >
                              {gr.score.toFixed(1)} / {gr.maxScore || 20}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="p-3 sm:p-4 border-t border-slate-200 bg-slate-50 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="px-4 py-2 bg-burgundy-900 text-white rounded-xl text-xs font-bold hover:bg-burgundy-950 transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL DE CARNET OFICIAL ESTUDIANTIL CON CÓDIGO QR                       */}
      {/* ========================================================================= */}
      {showCardModal && (
        <StudentCardModal
          student={currentUser}
          onClose={() => setShowCardModal(false)}
        />
      )}
    </div>
  );
};
