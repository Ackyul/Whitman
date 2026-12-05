'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { User, Course, AcademicClass } from '../types';
import {
  fetchCoursesApi,
  fetchAcademicClasses,
  fetchSessionsApi,
  createSessionApi,
  deleteSessionApi,
  createGradesBulk,
  uploadMaterialFileApi,
} from '../lib/api';
import {
  BookOpen,
  ChevronRight,
  Plus,
  X,
  FileText,
  ExternalLink,
  Trash2,
  Award,
  Save,
  ArrowLeft,
  Calendar,
  Link2,
  Upload,
  File as FileIcon,
  Image as ImageIcon,
  FolderOpen,
} from 'lucide-react';

interface Props {
  currentUser: User;
  students: User[];
  onRefresh: () => void;
}

interface MaterialItem {
  title: string;
  url: string;
  mimeType?: string;
  size?: number;
}

interface ActivitySession {
  id: string;
  courseId?: string;
  courseName: string;
  gradeName: string;
  sessionNumber: number;
  title: string;
  topic?: string;
  date?: string;
  materials?: MaterialItem[];
  homework?: string;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const TeacherCoursesPanel: React.FC<Props> = ({
  currentUser,
  students,
  onRefresh,
}) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [loading, setLoading] = useState(true);

  // Curso abierto
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedSection, setSelectedSection] = useState<string>('TODAS');
  const [activities, setActivities] = useState<ActivitySession[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  // Vista dentro del modal de curso: 'lista' | 'crear' | 'detalle'
  const [modalView, setModalView] = useState<'lista' | 'crear' | 'detalle'>('lista');
  const [selectedActivity, setSelectedActivity] = useState<ActivitySession | null>(null);

  // Formulario nueva actividad
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newHomework, setNewHomework] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [uploadedMaterials, setUploadedMaterials] = useState<MaterialItem[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [savingActivity, setSavingActivity] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Panel opcional de "Añadir notas" dentro de una actividad
  const [showGradesForm, setShowGradesForm] = useState(false);
  const [gradeScores, setGradeScores] = useState<Record<string, string>>({});
  const [savingGrades, setSavingGrades] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchCoursesApi(), fetchAcademicClasses()])
      .then(([crs, cls]) => {
        if (!active) return;
        setCourses(crs || []);
        setClasses(cls || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const myCourses = useMemo(() => {
    const teacherNorm = (currentUser.name || '').trim().toLowerCase();
    const assigned = courses.filter((c) => {
      if (!c.teacherName) return false;
      const t = c.teacherName.trim().toLowerCase();
      return t === teacherNorm || t.includes(teacherNorm) || teacherNorm.includes(t);
    });

    const isDirectorOrAdmin =
      currentUser.role === 'ADMIN' ||
      currentUser.hierarchy === 'DIRECTOR' ||
      currentUser.hierarchy === 'COORDINADOR';

    if (assigned.length > 0) return assigned;
    return isDirectorOrAdmin ? courses : [];
  }, [courses, currentUser]);

  const isAcademiaCourse = (course: Course) => {
    const lvl = (course.level || '').toUpperCase();
    const gr = (course.gradeName || '').toUpperCase();
    return lvl.includes('ACADEMIA') || gr.includes('ACADEMIA') || gr.includes('CICLO') || gr.includes('UNSA');
  };

  const sectionsForCourse = useMemo(() => {
    if (!selectedCourse) return [];
    const targetGrade = selectedCourse.gradeName.trim().toLowerCase();
    const secs = classes
      .filter((cl) => cl.grade.trim().toLowerCase() === targetGrade)
      .map((cl) => cl.section.trim())
      .filter(Boolean);
    return Array.from(new Set(secs));
  }, [selectedCourse, classes]);

  const loadCourseActivities = async (course: Course) => {
    setLoadingActivities(true);
    try {
      const data = await fetchSessionsApi(course.courseName, course.gradeName);
      setActivities(data || []);
    } catch {
      setActivities([]);
    } finally {
      setLoadingActivities(false);
    }
  };

  const handleOpenCourse = (course: Course) => {
    setSelectedCourse(course);
    setSelectedSection('TODAS');
    setModalView('lista');
    setSelectedActivity(null);
    setShowGradesForm(false);
    loadCourseActivities(course);
  };

  const handleCloseCourse = () => {
    setSelectedCourse(null);
    setSelectedActivity(null);
    setModalView('lista');
    setShowGradesForm(false);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingFile(true);
    try {
      for (const file of files) {
        if (file.size > 4 * 1024 * 1024) {
          alert(`"${file.name}" supera 4 MB. Para archivos pesados usa "Pegar enlace" (Google Drive).`);
          continue;
        }
        const uploaded = await uploadMaterialFileApi(file);
        setUploadedMaterials((prev) => [
          ...prev,
          {
            title: uploaded.title,
            url: uploaded.url,
            mimeType: uploaded.mimeType,
            size: uploaded.size,
          },
        ]);
      }
    } catch (err: any) {
      alert(err.message || 'Error al subir archivo');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddLinkMaterial = () => {
    const cleanUrl = linkUrl.trim();
    if (!cleanUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
    setUploadedMaterials((prev) => [
      ...prev,
      {
        title: linkTitle.trim() || 'Enlace de material',
        url: normalizedUrl,
      },
    ]);
    setLinkTitle('');
    setLinkUrl('');
    setShowLinkInput(false);
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !newTitle.trim()) return;

    // Si dejó un enlace escrito sin presionar "Añadir", incluirlo automáticamente
    const finalMaterials = [...uploadedMaterials];
    if (linkUrl.trim()) {
      const normalizedUrl = /^https?:\/\//i.test(linkUrl.trim())
        ? linkUrl.trim()
        : `https://${linkUrl.trim()}`;
      finalMaterials.push({
        title: linkTitle.trim() || 'Enlace de material',
        url: normalizedUrl,
      });
    }

    setSavingActivity(true);
    try {
      await createSessionApi({
        courseId: selectedCourse.id,
        courseName: selectedCourse.courseName,
        gradeName: selectedCourse.gradeName,
        sessionNumber: activities.length + 1,
        title: newTitle.trim(),
        topic: newTopic.trim(),
        date: newDate,
        materials: finalMaterials,
        homework: newHomework.trim(),
      });
      setNewTitle('');
      setNewTopic('');
      setNewHomework('');
      setUploadedMaterials([]);
      setLinkTitle('');
      setLinkUrl('');
      setShowLinkInput(false);
      await loadCourseActivities(selectedCourse);
      setModalView('lista');
    } catch (err: any) {
      alert(err.message || 'Error al crear actividad');
    } finally {
      setSavingActivity(false);
    }
  };

  const handleDeleteActivity = async (act: ActivitySession) => {
    if (!selectedCourse) return;
    if (!confirm(`¿Eliminar la actividad "${act.title}"?`)) return;
    try {
      await deleteSessionApi(act.id);
      setSelectedActivity(null);
      setModalView('lista');
      await loadCourseActivities(selectedCourse);
    } catch (err: any) {
      alert(err.message || 'Error al eliminar actividad');
    }
  };

  const studentsForCourse = useMemo(() => {
    if (!selectedCourse) return [];
    const targetGrade = selectedCourse.gradeName.trim().toLowerCase();
    return students.filter((s) => {
      if (s.role !== 'ALUMNO') return false;
      const raw = (s.gradeOrClass || '').trim();
      const parts = raw.split(' - ');
      const g = (parts[0] || '').trim().toLowerCase();
      const sec = (parts[1] || '').trim().toLowerCase();
      if (g !== targetGrade && !raw.toLowerCase().includes(targetGrade)) return false;
      if (selectedSection !== 'TODAS' && sec !== selectedSection.trim().toLowerCase()) return false;
      return true;
    });
  }, [selectedCourse, selectedSection, students]);

  const handleSaveActivityGrades = async () => {
    if (!selectedCourse || !selectedActivity) return;
    const payload: any[] = [];
    for (const st of studentsForCourse) {
      const val = gradeScores[st.id];
      if (val !== undefined && val !== '') {
        const num = parseFloat(val);
        if (isNaN(num) || num < 0 || num > 20) {
          alert(`Nota inválida para ${st.name} (0 a 20).`);
          return;
        }
        payload.push({
          userId: st.id,
          userName: st.name,
          userDni: st.dni,
          course: selectedCourse.courseName,
          title: selectedActivity.title,
          score: num,
          maxScore: 20,
          evaluationType: 'PRACTICA',
          period: isAcademiaCourse(selectedCourse) ? 'Práctica de curso' : 'Bimestre I',
          teacherName: currentUser.name || 'Docente Willman',
          feedback: '',
        });
      }
    }

    if (payload.length === 0) {
      alert('Ingresa al menos una nota.');
      return;
    }

    setSavingGrades(true);
    try {
      const res = await createGradesBulk(payload);
      alert(res.message || 'Notas guardadas.');
      setGradeScores({});
      setShowGradesForm(false);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al guardar notas');
    } finally {
      setSavingGrades(false);
    }
  };

  const renderMaterialIcon = (mat: MaterialItem) => {
    const mime = mat.mimeType || '';
    const isUploaded = mat.url?.startsWith('/api/academic/materials/');
    if (mime.startsWith('image/')) {
      return (
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
          <ImageIcon className="w-5 h-5" />
        </div>
      );
    }
    if (mime.includes('pdf') || mat.title.toLowerCase().endsWith('.pdf')) {
      return (
        <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5" />
        </div>
      );
    }
    if (isUploaded) {
      return (
        <div className="w-10 h-10 rounded-xl bg-burgundy-50 text-burgundy-900 border border-burgundy-200 flex items-center justify-center shrink-0">
          <FileIcon className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
        <Link2 className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-burgundy-900 text-lionGold-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Mis cursos</h2>
        </div>
        <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
          {myCourses.length} {myCourses.length === 1 ? 'curso' : 'cursos'}
        </span>
      </div>

      {loading ? (
        <div className="py-8 text-center">
          <div className="animate-spin w-6 h-6 border-2 border-burgundy-900 border-t-transparent rounded-full mx-auto" />
        </div>
      ) : myCourses.length === 0 ? (
        <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-1.5">
          <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-500">Aún no tienes cursos asignados.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {myCourses.map((crs) => {
            const isAcad = isAcademiaCourse(crs);
            const crsSections = Array.from(
              new Set(
                classes
                  .filter((cl) => cl.grade.trim().toLowerCase() === crs.gradeName.trim().toLowerCase())
                  .map((cl) => cl.section.trim())
                  .filter(Boolean)
              )
            );

            return (
              <button
                key={crs.id}
                type="button"
                onClick={() => handleOpenCourse(crs)}
                className="text-left bg-slate-50/80 hover:bg-white rounded-2xl p-4 border border-slate-200 hover:border-burgundy-400 hover:shadow-sm transition flex items-center justify-between gap-3 min-h-[92px] group"
              >
                <div className="min-w-0 space-y-1.5">
                  <span className="inline-block text-xs font-bold text-burgundy-900 bg-burgundy-50 border border-burgundy-100 px-2 py-0.5 rounded-lg">
                    {crs.gradeName}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-burgundy-900 truncate">
                    {crs.courseName}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {isAcad ? 'Clase' : 'Sección'}:{' '}
                    {crsSections.length > 0 ? crsSections.join(', ') : 'General'}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 group-hover:bg-burgundy-900 group-hover:text-white group-hover:border-burgundy-900 flex items-center justify-center text-slate-400 transition shrink-0">
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* MODAL ESPACIO DEL CURSO (DISEÑO MODERNO WILLMAN) */}
      {selectedCourse && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Cabecera Institucional Azul Willman */}
            <div className="bg-gradient-to-r from-burgundy-950 via-burgundy-900 to-burgundy-800 text-white px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {modalView !== 'lista' && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalView('lista');
                      setSelectedActivity(null);
                      setShowGradesForm(false);
                    }}
                    aria-label="Volver a actividades"
                    className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0 transition"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold bg-lionGold-500 text-burgundy-950 px-2 py-0.5 rounded-md">
                      {selectedCourse.gradeName}
                    </span>
                    {selectedSection !== 'TODAS' && (
                      <span className="text-xs font-semibold text-burgundy-100">
                        {isAcademiaCourse(selectedCourse) ? `Clase ${selectedSection}` : `Sección ${selectedSection}`}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white truncate mt-1">
                    {modalView === 'crear'
                      ? 'Nueva actividad'
                      : modalView === 'detalle' && selectedActivity
                      ? selectedActivity.title
                      : selectedCourse.courseName}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseCourse}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Contenido */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/50">
              {/* VISTA 1: LISTA DE ACTIVIDADES */}
              {modalView === 'lista' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {sectionsForCourse.length > 0 ? (
                      <select
                        value={selectedSection}
                        onChange={(e) => setSelectedSection(e.target.value)}
                        aria-label={isAcademiaCourse(selectedCourse) ? 'Clase' : 'Sección'}
                        className="w-full sm:w-56 text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
                      >
                        <option value="TODAS">
                          {isAcademiaCourse(selectedCourse) ? 'Todas las clases' : 'Todas las secciones'}
                        </option>
                        {sectionsForCourse.map((sec) => (
                          <option key={sec} value={sec}>
                            {isAcademiaCourse(selectedCourse) ? `Clase ${sec}` : `Sección ${sec}`}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-sm font-bold text-slate-700">
                        Actividades ({activities.length})
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setModalView('crear')}
                      className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-5 py-3 text-sm min-h-11 flex items-center justify-center gap-2 shadow-sm transition"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Nueva actividad</span>
                    </button>
                  </div>

                  {loadingActivities ? (
                    <div className="py-14 text-center">
                      <div className="animate-spin w-7 h-7 border-2 border-burgundy-900 border-t-transparent rounded-full mx-auto" />
                    </div>
                  ) : activities.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-12 px-6 text-center space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-burgundy-50 text-burgundy-900 flex items-center justify-center mx-auto">
                        <FolderOpen className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-base font-bold text-slate-900">Sin actividades todavía</p>
                        <p className="text-sm text-slate-500">
                          Crea tu primera actividad para subir separatas, PDFs o tareas.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalView('crear')}
                        className="inline-flex items-center justify-center gap-2 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-5 py-3 text-sm min-h-11 transition"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Crear primera actividad</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activities.map((act, idx) => {
                        const matCount = Array.isArray(act.materials) ? act.materials.length : 0;
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => {
                              setSelectedActivity(act);
                              setShowGradesForm(false);
                              setModalView('detalle');
                            }}
                            className="w-full text-left bg-white hover:border-burgundy-400 rounded-2xl p-4 border border-slate-200 transition flex items-center justify-between gap-3 group shadow-2xs"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-burgundy-50 text-burgundy-900 font-black text-sm flex items-center justify-center shrink-0">
                                #{act.sessionNumber || idx + 1}
                              </div>
                              <div className="min-w-0 space-y-1">
                                <p className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-burgundy-900 truncate">
                                  {act.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                  {act.date && (
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="w-3.5 h-3.5" />
                                      {act.date}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1 font-semibold text-burgundy-800">
                                    <FileText className="w-3.5 h-3.5" />
                                    {matCount} {matCount === 1 ? 'archivo' : 'archivos'}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-burgundy-900 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* VISTA 2: CREAR NUEVA ACTIVIDAD + SUBIDA DIRECTA DE ARCHIVOS */}
              {modalView === 'crear' && (
                <form onSubmit={handleCreateActivity} className="space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Nombre del tema *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ej: Leyes de Exponentes"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 focus:border-burgundy-800 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Fecha</label>
                        <input
                          type="date"
                          value={newDate}
                          onChange={(e) => setNewDate(e.target.value)}
                          className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          Tarea o indicación (opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: Resolver ejercicios 1 al 10"
                          value={newHomework}
                          onChange={(e) => setNewHomework(e.target.value)}
                          className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Descripción (opcional)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Resumen breve del tema..."
                        value={newTopic}
                        onChange={(e) => setNewTopic(e.target.value)}
                        className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3"
                      />
                    </div>
                  </div>

                  {/* ZONA DE SUBIDA DE ARCHIVOS */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">Material de clase</span>
                      <button
                        type="button"
                        onClick={() => setShowLinkInput((v) => !v)}
                        className="text-xs font-bold text-burgundy-900 hover:underline inline-flex items-center gap-1"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{showLinkInput ? 'Ocultar enlace' : 'Pegar enlace (Drive/Video)'}</span>
                      </button>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />

                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border-2 border-dashed border-burgundy-200 hover:border-burgundy-500 bg-burgundy-50/40 hover:bg-burgundy-50 rounded-2xl p-5 text-center transition flex flex-col items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {uploadingFile ? (
                        <>
                          <div className="animate-spin w-6 h-6 border-2 border-burgundy-900 border-t-transparent rounded-full" />
                          <span className="text-sm font-bold text-burgundy-900">Subiendo archivo...</span>
                        </>
                      ) : (
                        <>
                          <div className="w-11 h-11 rounded-xl bg-burgundy-900 text-white flex items-center justify-center">
                            <Upload className="w-5 h-5" />
                          </div>
                          <span className="text-sm font-bold text-burgundy-950">
                            Subir archivos desde tu celular o PC
                          </span>
                          <span className="text-xs text-slate-500">
                            PDF, Word, PowerPoint, Excel o imágenes (máx. 4 MB)
                          </span>
                        </>
                      )}
                    </button>

                    {/* Opción alternativa: pegar enlace */}
                    {showLinkInput && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Nombre (ej: Video de clase)"
                            value={linkTitle}
                            onChange={(e) => setLinkTitle(e.target.value)}
                            className="text-base sm:text-sm border border-slate-200 rounded-xl px-3 py-2.5 bg-white"
                          />
                          <input
                            type="url"
                            placeholder="https://drive.google.com/..."
                            value={linkUrl}
                            onChange={(e) => setLinkUrl(e.target.value)}
                            className="text-base sm:text-sm border border-slate-200 rounded-xl px-3 py-2.5 bg-white"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleAddLinkMaterial}
                          className="w-full sm:w-auto bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs px-4 py-2.5 rounded-xl min-h-10"
                        >
                          Agregar enlace
                        </button>
                      </div>
                    )}

                    {/* Lista de archivos/enlaces ya adjuntados */}
                    {uploadedMaterials.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {uploadedMaterials.map((mat, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2.5"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {renderMaterialIcon(mat)}
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900 truncate">{mat.title}</p>
                                {mat.size ? (
                                  <p className="text-xs text-slate-500">{formatBytes(mat.size)}</p>
                                ) : (
                                  <p className="text-xs text-slate-500 truncate">{mat.url}</p>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setUploadedMaterials((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Quitar archivo"
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-white shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setModalView('lista')}
                      className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-5 py-3 text-sm min-h-11"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingActivity || uploadingFile}
                      className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-6 py-3 text-sm min-h-11 disabled:opacity-50"
                    >
                      {savingActivity ? 'Publicando...' : 'Publicar actividad'}
                    </button>
                  </div>
                </form>
              )}

              {/* VISTA 3: DETALLE DE ACTIVIDAD (MATERIALES + OPCIÓN AÑADIR NOTAS) */}
              {modalView === 'detalle' && selectedActivity && (
                <div className="space-y-4">
                  {(selectedActivity.topic || selectedActivity.homework) && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                      {selectedActivity.topic && (
                        <p className="text-sm text-slate-700 leading-relaxed">{selectedActivity.topic}</p>
                      )}
                      {selectedActivity.homework && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-900">
                          <strong>Tarea / Indicación:</strong> {selectedActivity.homework}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Materiales subidos */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <p className="text-xs font-bold text-slate-500 uppercase">Material de clase</p>
                    {selectedActivity.materials && selectedActivity.materials.length > 0 ? (
                      <div className="space-y-2">
                        {selectedActivity.materials.map((mat, idx) => (
                          <a
                            key={idx}
                            href={mat.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-3 bg-slate-50 hover:bg-burgundy-50 border border-slate-200 hover:border-burgundy-300 rounded-xl p-3 transition group"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {renderMaterialIcon(mat)}
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900 group-hover:text-burgundy-900 truncate">
                                  {mat.title || `Material ${idx + 1}`}
                                </p>
                                {mat.size && (
                                  <p className="text-xs text-slate-500">{formatBytes(mat.size)}</p>
                                )}
                              </div>
                            </div>
                            <ExternalLink className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-burgundy-900" />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-400 py-2">Sin archivos adjuntos.</p>
                    )}
                  </div>

                  {/* Acciones de la actividad */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => setShowGradesForm((v) => !v)}
                      className="flex-1 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 flex items-center justify-center gap-2 transition"
                    >
                      <Award className="w-4 h-4 text-lionGold-400" />
                      <span>{showGradesForm ? 'Ocultar notas' : 'Añadir notas a esta actividad'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteActivity(selectedActivity)}
                      className="bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-700 hover:text-rose-700 font-bold rounded-xl px-4 py-3 text-sm min-h-11 flex items-center justify-center gap-2 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Eliminar</span>
                    </button>
                  </div>

                  {/* Planilla rápida de notas para esta actividad */}
                  {showGradesForm && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          Calificar: {selectedActivity.title}
                        </p>
                        <button
                          type="button"
                          onClick={handleSaveActivityGrades}
                          disabled={savingGrades || studentsForCourse.length === 0}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-4 py-2.5 text-sm min-h-11 flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                        >
                          <Save className="w-4 h-4" />
                          <span>{savingGrades ? 'Guardando...' : 'Guardar notas'}</span>
                        </button>
                      </div>

                      {studentsForCourse.length === 0 ? (
                        <p className="text-sm text-slate-400 text-center py-4">
                          No hay alumnos en este curso/aula.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-72 overflow-y-auto">
                          {studentsForCourse.map((st) => (
                            <div
                              key={st.id}
                              className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900 truncate">{st.name}</p>
                                <p className="text-xs text-slate-500 font-mono">{st.dni}</p>
                              </div>
                              <input
                                type="number"
                                min="0"
                                max="20"
                                step="0.5"
                                placeholder="0-20"
                                value={gradeScores[st.id] || ''}
                                onChange={(e) =>
                                  setGradeScores((prev) => ({ ...prev, [st.id]: e.target.value }))
                                }
                                className="w-20 text-center font-mono font-bold text-base py-2 rounded-xl border border-slate-300 bg-white shrink-0"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
