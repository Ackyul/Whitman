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
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Saludo del alumno */}
      <div className="bg-gradient-to-r from-burgundy-950 via-burgundy-900 to-burgundy-850 text-white rounded-2xl p-5 sm:p-6 border border-lionGold-500/30">
        <h1 className="text-xl sm:text-2xl font-black font-serif text-white">
          ¡Hola León, {currentUser.name}!
        </h1>
      </div>

      {/* Lista de cursos */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-burgundy-900 shrink-0" />
            <span>Mis cursos</span>
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            {displayCourses.length} {displayCourses.length === 1 ? 'curso' : 'cursos'}
          </span>
        </div>

        {loadingCourses ? (
          <div className="py-10 text-center text-sm text-slate-500 space-y-2">
            <div className="animate-spin w-6 h-6 border-2 border-burgundy-800 border-t-transparent rounded-full mx-auto" />
            <p>Cargando cursos...</p>
          </div>
        ) : displayCourses.length === 0 ? (
          <div className="py-8 px-4 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600">
              Aún no tienes cursos asignados.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {displayCourses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCourse(c);
                  setCourseDetailTab('sesiones');
                }}
                className="w-full text-left bg-slate-50 hover:bg-white rounded-2xl p-4 border border-slate-200 hover:border-burgundy-300 transition flex items-center justify-between gap-3 min-h-[84px] group cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <span className="inline-block font-mono text-xs font-bold bg-burgundy-900 text-white px-2 py-0.5 rounded-lg">
                    {c.code}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-burgundy-900 transition truncate">
                    {c.subject}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {c.teacher}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-burgundy-900 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Modal detalle de curso (sesiones y notas) */}
      {selectedCourse && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSelectedCourse(null)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header del curso */}
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 space-y-1">
                <span className="inline-block font-mono text-xs font-bold bg-burgundy-900 text-white px-2 py-0.5 rounded-lg">
                  {selectedCourse.code}
                </span>
                <h3 className="text-lg font-black text-slate-900 leading-tight">
                  {selectedCourse.subject}
                </h3>
                <p className="text-sm text-slate-500 truncate">
                  {selectedCourse.teacher}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                aria-label="Cerrar"
                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Pestañas internas: Sesiones vs Notas */}
            <div className="px-4 sm:px-5 pt-3 pb-2 bg-white border-b border-slate-100 shrink-0">
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setCourseDetailTab('sesiones')}
                  className={`min-h-11 py-2.5 px-3 rounded-lg text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    courseDetailTab === 'sesiones'
                      ? 'bg-burgundy-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>Sesiones ({courseSessions.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCourseDetailTab('notas')}
                  className={`min-h-11 py-2.5 px-3 rounded-lg text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    courseDetailTab === 'notas'
                      ? 'bg-burgundy-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>Notas ({selectedCourseGrades.length})</span>
                </button>
              </div>
            </div>

            {/* Contenido */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {courseDetailTab === 'sesiones' && (
                <>
                  {loadingSessions ? (
                    <div className="py-10 text-center text-sm text-slate-500 space-y-2">
                      <div className="animate-spin w-6 h-6 border-2 border-burgundy-800 border-t-transparent rounded-full mx-auto" />
                      <p>Cargando sesiones...</p>
                    </div>
                  ) : courseSessions.length === 0 ? (
                    <div className="py-8 px-4 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-medium text-slate-600">
                        Sin sesiones publicadas aún.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {courseSessions.map((sess) => (
                        <div
                          key={sess.id}
                          className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold bg-burgundy-900 text-white px-2 py-0.5 rounded-lg">
                              Sesión {sess.sessionNumber}
                            </span>
                            {sess.date && (
                              <span className="text-xs text-slate-500 flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{sess.date}</span>
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-sm text-slate-900">
                            {sess.title}
                          </h4>

                          {sess.topic && (
                            <p className="text-sm text-slate-600">
                              {sess.topic}
                            </p>
                          )}

                          {sess.homework && (
                            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-900">
                              <strong>Tarea:</strong> {sess.homework}
                            </div>
                          )}

                          {sess.materials && Array.isArray(sess.materials) && sess.materials.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-2">
                              {sess.materials.map((mat: any, mIdx: number) => (
                                <a
                                  key={mIdx}
                                  href={mat.url || '#'}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-11 rounded-xl bg-white border border-slate-200 text-sm font-bold text-burgundy-900 hover:bg-burgundy-50 transition"
                                >
                                  <Download className="w-4 h-4 text-burgundy-800" />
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
                    <div className="py-8 px-4 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                      <Award className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-medium text-slate-600">
                        Sin notas registradas en este curso.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedCourseGrades.map((gr) => (
                        <div
                          key={gr.id}
                          className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="font-semibold text-slate-700">{gr.evaluationType}</span>
                              <span>•</span>
                              <span>{gr.date}</span>
                            </div>
                            <h5 className="font-bold text-sm text-slate-900 mt-0.5">
                              {gr.title}
                            </h5>
                            {gr.feedback && (
                              <p className="text-xs text-slate-500 mt-1">{gr.feedback}</p>
                            )}
                          </div>

                          <span
                            className={`text-sm font-black px-3 py-1.5 rounded-xl border shrink-0 ${
                              gr.score >= 14
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : gr.score >= 11
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}
                          >
                            {gr.score.toFixed(1)} / {gr.maxScore || 20}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-200 bg-white shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="w-full sm:w-auto sm:ml-auto sm:block bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de carnet estudiantil */}
      {showCardModal && (
        <StudentCardModal
          student={currentUser}
          onClose={() => setShowCardModal(false)}
        />
      )}
    </div>
  );
};
