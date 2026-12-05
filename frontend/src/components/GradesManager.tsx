'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { GradeRecord, User, UserRole, EvaluationType, Course, AcademicClass } from '../types';
import {
  BookOpen,
  PlusCircle,
  Search,
  Award,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  Edit2,
  Save,
  ClipboardList,
  Layers,
  X,
} from 'lucide-react';
import {
  createGrade,
  createGradesBulk,
  updateGradeApi,
  deleteGradeApi,
  fetchCoursesApi,
  createCourseApi,
  deleteCourseApi,
  fetchAcademicGradesApi,
  fetchAcademicClasses,
  fetchAcademicExamsApi,
  createAcademicExamApi,
  deleteAcademicExamApi,
  AcademicExam,
} from '../lib/api';

interface GradesManagerProps {
  grades: GradeRecord[];
  students: User[];
  currentRole: UserRole;
  currentUser?: User | null;
  linkedStudents?: User[];
  onRefresh: () => void;
}

const COLEGIO_PERIODS = [
  'Bimestre I',
  'Bimestre II',
  'Bimestre III',
  'Bimestre IV',
];

const EVAL_TYPE_LABELS: Record<string, string> = {
  PRACTICA: 'Práctica',
  EXAMEN_PARCIAL: 'Examen mensual',
  EXAMEN_FINAL: 'Examen bimestral',
  TAREA: 'Tarea',
  SIMULACRO: 'Simulacro',
};

export const GradesManager: React.FC<GradesManagerProps> = ({
  grades,
  students,
  currentRole,
  currentUser,
  linkedStudents = [],
  onRefresh,
}) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [academicGrades, setAcademicGrades] = useState<Array<{ id: string; name: string; level: string }>>([]);
  const [academicClasses, setAcademicClasses] = useState<AcademicClass[]>([]);
  const [academicExams, setAcademicExams] = useState<AcademicExam[]>([]);

  // Pestaña activa docente: 'planilla' | 'excel' | 'cursos' | 'ranking'
  const [teacherViewTab, setTeacherViewTab] = useState<'planilla' | 'excel' | 'cursos' | 'ranking'>('planilla');

  // Pestaña activa alumno/padre: 'ranking' | 'cursos'
  const [studentViewTab, setStudentViewTab] = useState<'ranking' | 'cursos'>('ranking');

  // Estado para Exámenes Ranking (simulacros sobre 80 preguntas, aparte de los cursos)
  const [rankingExamSelected, setRankingExamSelected] = useState<string>('');
  const [rankingMaxScore, setRankingMaxScore] = useState<number>(80);
  const [rankingScores, setRankingScores] = useState<Record<string, string>>({});
  const [savingRanking, setSavingRanking] = useState(false);

  // Filtros
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('TODAS');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('TODOS');
  const [searchQuery, setSearchQuery] = useState('');

  // Selector para Padre
  const [selectedStudentForParent, setSelectedStudentForParent] = useState<string>('');

  // Modales
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showExamModal, setShowExamModal] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeRecord | null>(null);

  // Nuevo Examen (solo Dirección / Coordinación)
  const [newExamName, setNewExamName] = useState('');
  const [newExamType, setNewExamType] = useState('RANKING');
  const [newExamDate, setNewExamDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [savingExam, setSavingExam] = useState(false);

  const canManageExams =
    currentRole === 'ADMIN' ||
    currentUser?.hierarchy === 'DIRECTOR' ||
    currentUser?.hierarchy === 'COORDINADOR';

  // Formulario Individual
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [modalCourse, setModalCourse] = useState('');
  const [evaluationTitle, setEvaluationTitle] = useState('');
  const [score, setScore] = useState('');
  const [evaluationType, setEvaluationType] = useState<EvaluationType>('PRACTICA');
  const [feedback, setFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  // Formulario Edición
  const [editScore, setEditScore] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editFeedback, setEditFeedback] = useState('');
  const [editPeriod, setEditPeriod] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Planilla Rápida
  const [rosterCourse, setRosterCourse] = useState('');
  const [rosterEvalType, setRosterEvalType] = useState<EvaluationType>('PRACTICA');
  const [rosterEvalTitle, setRosterEvalTitle] = useState('');
  const [rosterScores, setRosterScores] = useState<Record<string, string>>({});
  const [rosterFeedbacks, setRosterFeedbacks] = useState<Record<string, string>>({});
  const [savingRoster, setSavingRoster] = useState(false);

  // Excel
  const [excelPasteText, setExcelPasteText] = useState('');
  const [excelCourse, setExcelCourse] = useState('');
  const [excelEvalType, setExcelEvalType] = useState<EvaluationType>('PRACTICA');
  const [excelEvalTitle, setExcelEvalTitle] = useState('');
  const [excelSaving, setExcelSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Nuevo Curso
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseTeacher, setNewCourseTeacher] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);

  const loadAcademicStructure = async () => {
    try {
      const [crs, grds, cls, exms] = await Promise.all([
        fetchCoursesApi(),
        fetchAcademicGradesApi(),
        fetchAcademicClasses(),
        fetchAcademicExamsApi(),
      ]);
      setCourses(crs);
      setAcademicGrades(grds);
      setAcademicClasses(cls);
      setAcademicExams(exms);

      if (grds.length > 0 && !selectedGrade) {
        setSelectedGrade(grds[0].name);
      }
    } catch (e) {
      console.warn('Error cargando estructura académica:', e);
    }
  };

  useEffect(() => {
    loadAcademicStructure();
  }, []);

  const extractGradeAndSection = (gradeOrClass?: string) => {
    if (!gradeOrClass) return { grade: '', section: '' };
    const parts = gradeOrClass.split(' - ');
    return {
      grade: parts[0]?.trim() || '',
      section: parts[1]?.trim() || '',
    };
  };

  const activeStudent = useMemo(() => {
    if (currentRole === 'ALUMNO') return currentUser;
    if (currentRole === 'PADRE') {
      if (selectedStudentForParent) {
        return linkedStudents.find((s) => s.id === selectedStudentForParent) || linkedStudents[0] || null;
      }
      return linkedStudents[0] || null;
    }
    return null;
  }, [currentRole, currentUser, linkedStudents, selectedStudentForParent]);

  const isAcademiaMode = useMemo(() => {
    if (currentRole === 'ALUMNO' || currentRole === 'PADRE') {
      const gr = activeStudent?.gradeOrClass?.toUpperCase() || '';
      return gr.includes('ACADEMIA') || gr.includes('UNSA') || gr.includes('CICLO') || activeStudent?.level === 'ACADEMIA' || true;
    }
    const currentGradeObj = academicGrades.find((g) => g.name === selectedGrade);
    const lvl = currentGradeObj?.level?.toUpperCase() || '';
    const gName = selectedGrade?.toUpperCase() || '';
    return lvl.includes('ACADEMIA') || gName.includes('ACADEMIA') || gName.includes('UNSA') || gName.includes('CICLO');
  }, [currentRole, activeStudent, academicGrades, selectedGrade]);

  const activePeriods = useMemo(() => {
    if (!isAcademiaMode) return COLEGIO_PERIODS;

    const targetGrade =
      currentRole === 'ALUMNO' || currentRole === 'PADRE'
        ? extractGradeAndSection(activeStudent?.gradeOrClass).grade
        : selectedGrade;

    const examNames = academicExams
      .filter(
        (ex) =>
          !targetGrade ||
          !ex.gradeName ||
          ex.gradeName === 'TODOS' ||
          ex.gradeName.trim().toLowerCase() === targetGrade.trim().toLowerCase()
      )
      .map((ex) => ex.name.trim())
      .filter(Boolean);

    // También incluir periodos reales que ya existan en notas guardadas en BD (excluyendo genéricos)
    const gradePeriods = grades
      .map((g) => (g.period || '').trim())
      .filter((p) => p && p !== 'Práctica de curso' && !p.startsWith('Bimestre '));

    return Array.from(new Set([...examNames, ...gradePeriods]));
  }, [isAcademiaMode, academicExams, grades, currentRole, activeStudent, selectedGrade]);

  const defaultPeriodValue = isAcademiaMode
    ? activePeriods[0] || 'Práctica de curso'
    : activePeriods[0] || 'Bimestre I';

  const availableSections = useMemo(() => {
    if (!selectedGrade) return [];
    const classesOfGrade = academicClasses.filter(
      (c) => c.grade.trim().toLowerCase() === selectedGrade.trim().toLowerCase()
    );
    const sections = classesOfGrade.map((c) => c.section.trim());
    return Array.from(new Set(sections));
  }, [selectedGrade, academicClasses]);

  const coursesForCurrentGrade = useMemo(() => {
    const targetGrade =
      currentRole === 'ALUMNO' || currentRole === 'PADRE'
        ? extractGradeAndSection(activeStudent?.gradeOrClass).grade
        : selectedGrade;

    if (!targetGrade) return [];
    const list = courses.filter(
      (c) => c.gradeName.trim().toLowerCase() === targetGrade.trim().toLowerCase()
    );

    // Si el usuario es DOCENTE, mostrar estrictamente sus cursos asignados (nunca cursos de otros docentes)
    if (currentRole === 'DOCENTE' && currentUser?.name) {
      const teacherNameNorm = currentUser.name.trim().toLowerCase();
      return list.filter((c) => {
        if (!c.teacherName) return false;
        const cTNorm = c.teacherName.trim().toLowerCase();
        return cTNorm === teacherNameNorm || cTNorm.includes(teacherNameNorm) || teacherNameNorm.includes(cTNorm);
      });
    }

    return list;
  }, [courses, currentRole, activeStudent, selectedGrade, currentUser]);

  useEffect(() => {
    if (coursesForCurrentGrade.length > 0) {
      if (!rosterCourse || !coursesForCurrentGrade.some((c) => c.courseName === rosterCourse)) {
        setRosterCourse(coursesForCurrentGrade[0].courseName);
      }
      if (!excelCourse || !coursesForCurrentGrade.some((c) => c.courseName === excelCourse)) {
        setExcelCourse(coursesForCurrentGrade[0].courseName);
      }
    }
  }, [coursesForCurrentGrade, rosterCourse, excelCourse]);

  const studentsInSelection = useMemo(() => {
    if (!selectedGrade) return [];
    return students.filter((s) => {
      if (s.role !== 'ALUMNO') return false;
      const { grade, section } = extractGradeAndSection(s.gradeOrClass);
      if (grade.toLowerCase() !== selectedGrade.toLowerCase()) return false;
      if (selectedSection !== 'TODAS' && section.toLowerCase() !== selectedSection.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [students, selectedGrade, selectedSection]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseName.trim() || !selectedGrade) return;

    const currentGradeObj = academicGrades.find((g) => g.name === selectedGrade);
    const lvl = currentGradeObj?.level || (selectedGrade.includes('Secundaria') ? 'SECUNDARIA' : 'PRIMARIA');

    setSavingCourse(true);
    try {
      await createCourseApi({
        gradeName: selectedGrade,
        courseName: newCourseName.trim(),
        level: lvl,
        teacherName: newCourseTeacher.trim() || undefined,
      });

      setNewCourseName('');
      setNewCourseTeacher('');
      setShowCourseModal(false);
      await loadAcademicStructure();
    } catch (err: any) {
      alert(err.message || 'Error al crear curso');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (courseId: string, courseName: string) => {
    if (!confirm(`¿Eliminar el curso "${courseName}"?`)) return;
    try {
      await deleteCourseApi(courseId);
      await loadAcademicStructure();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar curso');
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamName.trim()) return;
    setSavingExam(true);
    try {
      await createAcademicExamApi({
        name: newExamName.trim(),
        examType: newExamType,
        gradeName: selectedGrade || 'TODOS',
        examDate: newExamDate,
      });
      setNewExamName('');
      await loadAcademicStructure();
    } catch (err: any) {
      alert(err.message || 'Error al crear examen');
    } finally {
      setSavingExam(false);
    }
  };

  const handleDeleteExam = async (examId: string, examName: string) => {
    if (!confirm(`¿Eliminar el examen "${examName}"?`)) return;
    try {
      await deleteAcademicExamApi(examId);
      if (selectedPeriod === examName) setSelectedPeriod('TODOS');
      await loadAcademicStructure();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar examen');
    }
  };

  const handleSubmitGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !modalCourse || !evaluationTitle.trim() || score === '') {
      alert('Completa todos los campos obligatorios.');
      return;
    }

    const numScore = parseFloat(score);
    if (isNaN(numScore) || numScore < 0 || numScore > 20) {
      alert('La nota debe ser de 0 a 20.');
      return;
    }

    setSavingGrade(true);
    try {
      await createGrade({
        userId: selectedStudentId,
        course: modalCourse,
        title: evaluationTitle.trim(),
        score: numScore,
        maxScore: 20,
        evaluationType,
        period: selectedPeriod === 'TODOS' ? defaultPeriodValue : selectedPeriod,
        teacherName: currentUser?.name || 'Docente Willman',
        feedback: feedback.trim(),
      });

      setScore('');
      setEvaluationTitle('');
      setFeedback('');
      setShowGradeModal(false);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al guardar');
    } finally {
      setSavingGrade(false);
    }
  };

  const handleSaveRosterGrades = async () => {
    if (!rosterCourse) {
      alert('Selecciona un curso.');
      return;
    }
    const title = rosterEvalTitle.trim() || `${rosterEvalType} - ${new Date().toLocaleDateString('es-PE')}`;

    const gradesToSubmit: any[] = [];
    for (const student of studentsInSelection) {
      const val = rosterScores[student.id];
      if (val !== undefined && val !== '') {
        const num = parseFloat(val);
        if (isNaN(num) || num < 0 || num > 20) {
          alert(`Nota inválida para ${student.name}`);
          return;
        }
        gradesToSubmit.push({
          userId: student.id,
          userName: student.name,
          userDni: student.dni,
          course: rosterCourse,
          title,
          score: num,
          maxScore: 20,
          evaluationType: rosterEvalType,
          period: selectedPeriod === 'TODOS' ? defaultPeriodValue : selectedPeriod,
          teacherName: currentUser?.name || 'Docente Willman',
          feedback: rosterFeedbacks[student.id] || '',
        });
      }
    }

    if (gradesToSubmit.length === 0) {
      alert('Ingresa al menos una nota.');
      return;
    }

    setSavingRoster(true);
    try {
      const res = await createGradesBulk(gradesToSubmit);
      alert(res.message || '¡Notas guardadas!');
      setRosterScores({});
      setRosterFeedbacks({});
      setRosterEvalTitle('');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al guardar notas');
    } finally {
      setSavingRoster(false);
    }
  };

  const handleDownloadExcelTemplate = () => {
    const headers = ['DNI', 'Nombre', 'Nota', 'Observacion'];
    const rows =
      studentsInSelection.length > 0
        ? studentsInSelection.map((s) => [s.dni, `"${s.name.replace(/"/g, '""')}"`, '', ''])
        : [
            ['71234561', '"Juan Pérez"', '18', ''],
            ['71234562', '"María Gómez"', '16', ''],
          ];

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanSection = selectedSection.replace(/\s+/g, '_');
    const cleanGrade = selectedGrade.replace(/\s+/g, '_');
    link.setAttribute('download', `Plantilla_${cleanGrade}_${cleanSection}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const parsedExcelRows = useMemo(() => {
    if (!excelPasteText.trim()) return [];

    const lines = excelPasteText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const results: Array<{
      dni: string;
      name: string;
      score: number | null;
      feedback: string;
      valid: boolean;
      error?: string;
      studentObj?: User;
    }> = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i === 0 && (line.toLowerCase().includes('dni') || line.toLowerCase().includes('nombre') || line.toLowerCase().includes('nota'))) {
        continue;
      }

      let parts: string[] = [];
      if (line.includes('\t')) parts = line.split('\t');
      else if (line.includes(';')) parts = line.split(';');
      else parts = line.split(',');

      const rawDni = String(parts[0] || '').replace(/["']/g, '').trim();
      const rawName = String(parts[1] || '').replace(/["']/g, '').trim();
      const rawScore = String(parts[2] || '').replace(/["']/g, '').trim();
      const rawFeedback = String(parts[3] || '').replace(/["']/g, '').trim();

      if (!rawDni) continue;

      const foundStudent = students.find((s) => s.dni.trim() === rawDni);
      let scoreNum: number | null = null;
      let valid = true;
      let error = '';

      if (rawScore !== '') {
        scoreNum = parseFloat(rawScore);
        if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 20) {
          valid = false;
          error = 'Nota inválida (0-20)';
        }
      } else {
        valid = false;
        error = 'Falta nota';
      }

      if (!foundStudent) {
        valid = false;
        error = 'DNI no encontrado';
      }

      results.push({
        dni: rawDni,
        name: foundStudent ? foundStudent.name : rawName || 'No identificado',
        score: scoreNum,
        feedback: rawFeedback,
        valid,
        error: error || undefined,
        studentObj: foundStudent,
      });
    }

    return results;
  }, [excelPasteText, students]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = String(evt.target?.result || '');
      setExcelPasteText(text);
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleSaveExcelImport = async () => {
    if (!excelCourse) {
      alert('Selecciona un curso.');
      return;
    }

    const validRows = parsedExcelRows.filter((r) => r.valid && r.studentObj && r.score !== null);
    if (validRows.length === 0) {
      alert('No hay filas válidas.');
      return;
    }

    const title = excelEvalTitle.trim() || `${excelEvalType} - Carga Excel (${new Date().toLocaleDateString('es-PE')})`;

    const bulkPayload = validRows.map((r) => ({
      userId: r.studentObj!.id,
      userName: r.studentObj!.name,
      userDni: r.studentObj!.dni,
      course: excelCourse,
      title,
      score: r.score!,
      maxScore: 20,
      evaluationType: excelEvalType,
      period: selectedPeriod === 'TODOS' ? defaultPeriodValue : selectedPeriod,
      teacherName: currentUser?.name || 'Docente Willman',
      feedback: r.feedback || '',
    }));

    setExcelSaving(true);
    try {
      const res = await createGradesBulk(bulkPayload);
      alert(res.message || '¡Notas registradas!');
      setExcelPasteText('');
      setExcelEvalTitle('');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al guardar notas');
    } finally {
      setExcelSaving(false);
    }
  };

  const handleOpenEdit = (grade: GradeRecord) => {
    setEditingGrade(grade);
    setEditScore(String(grade.score));
    setEditTitle(grade.title);
    setEditFeedback(grade.feedback || '');
    setEditPeriod(grade.period || (selectedPeriod === 'TODOS' ? defaultPeriodValue : selectedPeriod));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrade) return;

    const num = parseFloat(editScore);
    if (isNaN(num) || num < 0 || num > 20) {
      alert('La nota debe ser de 0 a 20.');
      return;
    }

    setSavingEdit(true);
    try {
      await updateGradeApi(editingGrade.id, {
        score: num,
        title: editTitle.trim(),
        feedback: editFeedback.trim(),
        period: editPeriod,
      });
      setEditingGrade(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al actualizar');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteGrade = async (gradeId: string, title: string) => {
    if (!confirm(`¿Eliminar la calificación "${title}"?`)) return;
    try {
      await deleteGradeApi(gradeId);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar');
    }
  };

  const getScoreBadge = (val: number) => {
    const color =
      val >= 14
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
        : val >= 11
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';

    return (
      <span className={`font-mono font-bold px-2.5 py-1 rounded-lg text-sm border shrink-0 ${color}`}>
        {val.toFixed(1)}
      </span>
    );
  };

  // ==========================================
  // VISTA 1: ALUMNO O APODERADO
  // ==========================================
  if (currentRole === 'ALUMNO' || currentRole === 'PADRE') {
    const studentInfo = activeStudent;
    const { grade: studentGrade, section: studentSection } = extractGradeAndSection(
      studentInfo?.gradeOrClass
    );

    const allMyGrades = grades.filter(
      (g) => g.userId === studentInfo?.id || g.userDni === studentInfo?.dni
    );

    const isRankingRecord = (g: GradeRecord) =>
      g.evaluationType === 'SIMULACRO' ||
      (g.course || '').trim().toLowerCase() === 'examen ranking' ||
      academicExams.some((ex) => ex.name.trim().toLowerCase() === (g.period || '').trim().toLowerCase());

    const myRankingGrades = allMyGrades.filter(isRankingRecord);
    const myCourseGrades = allMyGrades.filter((g) => !isRankingRecord(g));

    const overallAverage =
      myCourseGrades.length > 0
        ? (myCourseGrades.reduce((acc, curr) => acc + curr.score, 0) / myCourseGrades.length).toFixed(1)
        : null;

    // Calcular puesto automático en cada examen ranking
    const getRankForExam = (record: GradeRecord) => {
      const sameExam = grades
        .filter(
          (g) =>
            isRankingRecord(g) &&
            (g.title || g.period || '').trim().toLowerCase() ===
              (record.title || record.period || '').trim().toLowerCase()
        )
        .sort((a, b) => b.score - a.score);
      const pos = sameExam.findIndex(
        (g) => g.id === record.id || g.userDni === record.userDni
      );
      return pos >= 0 ? { pos: pos + 1, total: sameExam.length } : null;
    };

    return (
      <div className="space-y-4">
        {currentRole === 'PADRE' && linkedStudents.length > 1 && (
          <div className="bg-white p-2.5 rounded-2xl border border-slate-200 flex items-center gap-2 overflow-x-auto">
            {linkedStudents.map((child) => (
              <button
                key={child.id}
                onClick={() => setSelectedStudentForParent(child.id)}
                className={`min-h-11 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition ${
                  studentInfo?.id === child.id
                    ? 'bg-burgundy-900 text-white'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                {child.name}
              </button>
            ))}
          </div>
        )}

        {/* Resumen + Separación Exámenes Ranking vs Por Curso */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 truncate">
                {studentInfo?.name || 'Estudiante'}
              </h2>
              {(studentGrade || studentSection) && (
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {[studentGrade, studentSection].filter(Boolean).join(' • ')}
                </p>
              )}
            </div>

            {overallAverage && (
              <div className="bg-burgundy-900 text-white px-4 py-2.5 rounded-xl text-right shrink-0">
                <span className="text-xs text-lionGold-400 font-semibold block">Promedio</span>
                <span className="text-lg font-black font-mono">{overallAverage} / 20</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setStudentViewTab('ranking')}
              className={`min-h-11 px-3 py-2.5 rounded-lg text-sm font-bold transition flex items-center justify-center gap-2 ${
                studentViewTab === 'ranking'
                  ? 'bg-white text-burgundy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-4 h-4 shrink-0" />
              <span>Ranking ({myRankingGrades.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setStudentViewTab('cursos')}
              className={`min-h-11 px-3 py-2.5 rounded-lg text-sm font-bold transition flex items-center justify-center gap-2 ${
                studentViewTab === 'cursos'
                  ? 'bg-white text-burgundy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Por curso ({myCourseGrades.length})</span>
            </button>
          </div>
        </div>

        {/* SECCIÓN 1: EXÁMENES RANKING / SIMULACROS (SOBRE 80) */}
        {studentViewTab === 'ranking' && (
          myRankingGrades.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
              <Award className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-500">
                Aún no hay exámenes ranking publicados.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {myRankingGrades.map((ev) => {
                const rank = getRankForExam(ev);
                return (
                  <div
                    key={ev.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-base font-bold text-slate-900 truncate">
                          {ev.title || ev.period}
                        </h4>
                        {rank && (
                          <span className="text-xs font-bold bg-lionGold-500 text-burgundy-950 px-2 py-0.5 rounded-md">
                            Puesto #{rank.pos} de {rank.total}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {ev.date}
                        {ev.feedback ? ` • ${ev.feedback}` : ''}
                      </p>
                    </div>
                    <div className="bg-burgundy-900 text-white px-3.5 py-2 rounded-xl font-mono font-black text-base shrink-0">
                      {ev.score}
                      <span className="text-xs text-lionGold-400 font-semibold">
                        {' '}/ {ev.maxScore || 80}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* SECCIÓN 2: NOTAS POR CURSO (PRÁCTICAS) */}
        {studentViewTab === 'cursos' && (
          coursesForCurrentGrade.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-500">Aún no hay cursos registrados.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {coursesForCurrentGrade.map((crs) => {
                const courseEvals = myCourseGrades.filter(
                  (g) => g.course.trim().toLowerCase() === crs.courseName.trim().toLowerCase()
                );
                const courseAvg =
                  courseEvals.length > 0
                    ? (courseEvals.reduce((a, b) => a + b.score, 0) / courseEvals.length).toFixed(1)
                    : null;

                return (
                  <div
                    key={crs.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 truncate">{crs.courseName}</h3>
                        {crs.teacherName && (
                          <p className="text-xs text-slate-500 truncate">Prof. {crs.teacherName}</p>
                        )}
                      </div>
                      <span className="text-sm font-bold text-burgundy-900 shrink-0 font-mono">
                        {courseAvg ? `Prom. ${courseAvg}` : 'Sin notas'}
                      </span>
                    </div>

                    {courseEvals.length === 0 ? (
                      <p className="text-sm text-slate-400 py-1">Sin calificaciones todavía.</p>
                    ) : (
                      <div className="space-y-2">
                        {courseEvals.map((ev) => (
                          <div
                            key={ev.id}
                            className="bg-slate-50 p-3 rounded-xl flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">{ev.title}</p>
                              <p className="text-xs text-slate-500">
                                {EVAL_TYPE_LABELS[ev.evaluationType] || ev.evaluationType}
                              </p>
                            </div>
                            {getScoreBadge(ev.score)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>
    );
  }

  // ==========================================
  // VISTA 2: DOCENTE / DIRECTOR / ADMIN
  // ==========================================
  return (
    <div className="space-y-4">
      {/* Navegación y acciones principales */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Pestañas tipo segmented control con scroll horizontal en móvil */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto">
            <button
              onClick={() => setTeacherViewTab('planilla')}
              className={`min-h-11 px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
                teacherViewTab === 'planilla'
                  ? 'bg-white text-burgundy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Subir notas</span>
            </button>

            <button
              onClick={() => setTeacherViewTab('excel')}
              className={`min-h-11 px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
                teacherViewTab === 'excel'
                  ? 'bg-white text-burgundy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Desde Excel</span>
            </button>

            <button
              onClick={() => setTeacherViewTab('cursos')}
              className={`min-h-11 px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
                teacherViewTab === 'cursos'
                  ? 'bg-white text-burgundy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Cursos y notas</span>
            </button>

            {canManageExams && (
              <button
                onClick={() => {
                  setTeacherViewTab('ranking');
                  if (!rankingExamSelected && academicExams.length > 0) {
                    setRankingExamSelected(academicExams[0].name);
                  }
                }}
                className={`min-h-11 px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
                  teacherViewTab === 'ranking'
                    ? 'bg-burgundy-900 text-white shadow-xs'
                    : 'text-burgundy-900 hover:bg-white/70'
                }`}
              >
                <Award className="w-4 h-4" />
                <span>Exámenes Ranking</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageExams && isAcademiaMode && (
              <button
                onClick={() => setShowExamModal(true)}
                className="flex-1 sm:flex-none bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm min-h-11 flex items-center justify-center gap-1.5 transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Exámenes ({academicExams.length})</span>
              </button>
            )}

            <button
              onClick={() => setShowCourseModal(true)}
              className="flex-1 sm:flex-none bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm min-h-11 flex items-center justify-center gap-1.5 transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Nuevo curso</span>
            </button>

            <button
              onClick={() => {
                if (coursesForCurrentGrade.length > 0) {
                  setModalCourse(coursesForCurrentGrade[0].courseName);
                }
                setShowGradeModal(true);
              }}
              className="flex-1 sm:flex-none bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 flex items-center justify-center gap-1.5 transition"
            >
              <Award className="w-4 h-4 text-lionGold-400" />
              <span>Calificar uno</span>
            </button>
          </div>
        </div>
      </div>

      {/* PESTAÑA A: PLANILLA RÁPIDA POR AULA (Pasos: Curso -> Aula -> Tipo/Tema -> Notas) */}
      {teacherViewTab === 'planilla' && (
        <div className="space-y-4">
          {/* Paso 1, 2 y 3 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            {/* Paso 1: Curso */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-500">1. Curso</label>
              <select
                value={rosterCourse}
                onChange={(e) => setRosterCourse(e.target.value)}
                className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
              >
                {coursesForCurrentGrade.map((c) => (
                  <option key={c.id} value={c.courseName}>{c.courseName}</option>
                ))}
              </select>
            </div>

            {/* Paso 2: Aula */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-500">2. Aula y examen</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={selectedGrade}
                  onChange={(e) => {
                    setSelectedGrade(e.target.value);
                    setSelectedSection('TODAS');
                  }}
                  aria-label="Grado o ciclo"
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
                >
                  {academicGrades.map((g) => (
                    <option key={g.id} value={g.name}>{g.name}</option>
                  ))}
                </select>

                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  aria-label="Aula o sección"
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
                >
                  <option value="TODAS">Todas las aulas</option>
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>{sec}</option>
                  ))}
                  <option value="Sin Asignar">Sin asignar</option>
                </select>

                <select
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  aria-label={isAcademiaMode ? 'Examen Ranking' : 'Periodo'}
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-burgundy-900"
                >
                  <option value="TODOS">
                    {isAcademiaMode
                      ? activePeriods.length > 0
                        ? 'Práctica de curso (o elige examen)'
                        : 'Sin exámenes creados (práctica)'
                      : 'Periodo (por defecto)'}
                  </option>
                  {activePeriods.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Paso 3: Tipo y Tema */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-500">3. Tipo y tema</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={rosterEvalType}
                  onChange={(e) => setRosterEvalType(e.target.value as any)}
                  aria-label="Tipo de evaluación"
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
                >
                  <option value="PRACTICA">Práctica calificada</option>
                  <option value="EXAMEN_PARCIAL">Examen mensual</option>
                  <option value="EXAMEN_FINAL">Examen bimestral</option>
                  <option value="TAREA">Tarea / trabajo</option>
                  <option value="SIMULACRO">Simulacro</option>
                </select>

                <input
                  type="text"
                  placeholder="Tema (ej: Polinomios)"
                  value={rosterEvalTitle}
                  onChange={(e) => setRosterEvalTitle(e.target.value)}
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Paso 4: Notas */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                4. Notas ({studentsInSelection.length})
              </h3>

              <button
                onClick={handleSaveRosterGrades}
                disabled={savingRoster || studentsInSelection.length === 0}
                className="w-full sm:w-auto justify-center bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-3 rounded-xl text-sm min-h-11 flex items-center gap-2 transition disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingRoster ? 'Guardando...' : 'Guardar notas'}</span>
              </button>
            </div>

            {studentsInSelection.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-500">No hay alumnos en esta aula.</p>
              </div>
            ) : (
              <>
                {/* VISTA MÓVIL (TARJETAS TÁCTILES) */}
                <div className="block md:hidden space-y-3">
                  {studentsInSelection.map((student, idx) => {
                    const currentScore = rosterScores[student.id] || '';
                    return (
                      <div
                        key={student.id}
                        className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="font-bold text-sm text-slate-900 truncate">
                              {idx + 1}. {student.name}
                            </h4>
                            <p className="text-xs text-slate-500 font-mono mt-0.5">{student.dni}</p>
                          </div>

                          <input
                            type="number"
                            min="0"
                            max="20"
                            step="0.5"
                            placeholder="0-20"
                            aria-label={`Nota de ${student.name}`}
                            value={currentScore}
                            onChange={(e) =>
                              setRosterScores((prev) => ({ ...prev, [student.id]: e.target.value }))
                            }
                            className={`w-24 text-center font-mono font-black text-base py-2.5 min-h-11 rounded-xl border shrink-0 transition ${
                              currentScore !== ''
                                ? Number(currentScore) >= 14
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                                  : Number(currentScore) >= 11
                                  ? 'bg-amber-50 text-amber-800 border-amber-400'
                                  : 'bg-rose-50 text-rose-800 border-rose-400'
                                : 'bg-white text-slate-900 border-slate-300'
                            }`}
                          />
                        </div>

                        <input
                          type="text"
                          placeholder="Observación (opcional)"
                          value={rosterFeedbacks[student.id] || ''}
                          onChange={(e) =>
                            setRosterFeedbacks((prev) => ({ ...prev, [student.id]: e.target.value }))
                          }
                          className="w-full text-base sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:border-burgundy-800"
                        />
                      </div>
                    );
                  })}

                  <button
                    onClick={handleSaveRosterGrades}
                    disabled={savingRoster}
                    className="w-full justify-center bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-3 rounded-xl text-sm min-h-11 flex items-center gap-2 transition disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingRoster ? 'Guardando...' : 'Guardar notas'}</span>
                  </button>
                </div>

                {/* VISTA DESKTOP (TABLA) */}
                <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 font-bold text-xs border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-3">#</th>
                        <th className="py-3 px-3">DNI</th>
                        <th className="py-3 px-3">Alumno</th>
                        <th className="py-3 px-3 w-28">Nota (0-20)</th>
                        <th className="py-3 px-3">Observación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {studentsInSelection.map((student, idx) => {
                        const currentScore = rosterScores[student.id] || '';
                        return (
                          <tr key={student.id} className="hover:bg-slate-50 transition">
                            <td className="py-2.5 px-3 font-mono text-xs text-slate-400">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-mono text-xs font-semibold text-slate-600">{student.dni}</td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">{student.name}</td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min="0"
                                max="20"
                                step="0.5"
                                placeholder="0-20"
                                value={currentScore}
                                onChange={(e) =>
                                  setRosterScores((prev) => ({ ...prev, [student.id]: e.target.value }))
                                }
                                className="w-20 text-center font-mono font-bold text-sm px-2.5 py-2 rounded-xl border border-slate-300 focus:border-burgundy-700 focus:outline-none"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                placeholder="Comentario opcional..."
                                value={rosterFeedbacks[student.id] || ''}
                                onChange={(e) =>
                                  setRosterFeedbacks((prev) => ({ ...prev, [student.id]: e.target.value }))
                                }
                                className="w-full text-sm px-3 py-2 rounded-xl border border-slate-200 bg-white"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA B: CARGA DESDE EXCEL */}
      {teacherViewTab === 'excel' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">Cargar desde Excel</h3>

            <button
              onClick={handleDownloadExcelTemplate}
              className="w-full sm:w-auto justify-center bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4 py-3 rounded-xl text-sm min-h-11 flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" />
              <span>Descargar plantilla (.csv)</span>
            </button>
          </div>

          {/* Aula y Periodo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={selectedGrade}
              onChange={(e) => {
                setSelectedGrade(e.target.value);
                setSelectedSection('TODAS');
              }}
              aria-label="Grado o ciclo"
              className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
            >
              {academicGrades.map((g) => (
                <option key={g.id} value={g.name}>{g.name}</option>
              ))}
            </select>

            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              aria-label="Aula o sección"
              className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
            >
              <option value="TODAS">Todas las aulas</option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>{sec}</option>
              ))}
              <option value="Sin Asignar">Sin asignar</option>
            </select>

            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              aria-label={isAcademiaMode ? 'Examen Ranking' : 'Periodo'}
              className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-burgundy-900"
            >
              <option value="TODOS">
                {isAcademiaMode
                  ? activePeriods.length > 0
                    ? 'Práctica de curso (o elige examen)'
                    : 'Sin exámenes creados (práctica)'
                  : 'Periodo (por defecto)'}
              </option>
              {activePeriods.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Curso, Tipo y Título */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Curso</label>
              <select
                value={excelCourse}
                onChange={(e) => setExcelCourse(e.target.value)}
                className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
              >
                {coursesForCurrentGrade.map((c) => (
                  <option key={c.id} value={c.courseName}>{c.courseName}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Evaluación</label>
              <select
                value={excelEvalType}
                onChange={(e) => setExcelEvalType(e.target.value as any)}
                className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
              >
                <option value="PRACTICA">Práctica calificada</option>
                <option value="EXAMEN_PARCIAL">Examen mensual</option>
                <option value="EXAMEN_FINAL">Examen bimestral</option>
                <option value="TAREA">Tarea</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tema / Título</label>
              <input
                type="text"
                placeholder="Ej: Simulacro 1"
                value={excelEvalTitle}
                onChange={(e) => setExcelEvalTitle(e.target.value)}
                className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-600">
                Pega DNI, Nombre y Nota o sube un archivo .csv
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,text/csv,text/plain"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3.5 py-2.5 rounded-xl text-sm min-h-11 flex items-center gap-1.5 transition"
                >
                  <Upload className="w-4 h-4" />
                  <span>Subir .csv</span>
                </button>
                {excelPasteText && (
                  <button
                    type="button"
                    onClick={() => setExcelPasteText('')}
                    className="text-sm font-semibold text-rose-600 hover:underline px-2 py-2"
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={4}
              placeholder="71234561	Juan Pérez	18.5	Buen examen&#10;71234562	María Gómez	16	"
              value={excelPasteText}
              onChange={(e) => setExcelPasteText(e.target.value)}
              className="w-full font-mono text-base sm:text-sm p-3.5 rounded-xl border border-slate-200 bg-slate-50/50"
            />
          </div>

          {parsedExcelRows.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <span className="text-sm font-bold text-slate-700">
                {parsedExcelRows.filter((r) => r.valid).length} notas válidas
              </span>
              <button
                onClick={handleSaveExcelImport}
                disabled={excelSaving || !parsedExcelRows.some((r) => r.valid)}
                className="w-full sm:w-auto justify-center bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-3 rounded-xl text-sm min-h-11 flex items-center gap-2 transition disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{excelSaving ? 'Guardando...' : 'Guardar notas'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA C: CURSOS Y NOTAS */}
      {teacherViewTab === 'cursos' && (
        <div className="space-y-4">
          {/* Filtros */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={selectedGrade}
              onChange={(e) => {
                setSelectedGrade(e.target.value);
                setSelectedSection('TODAS');
              }}
              aria-label="Grado o ciclo"
              className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
            >
              {academicGrades.map((g) => (
                <option key={g.id} value={g.name}>{g.name}</option>
              ))}
            </select>

            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              aria-label="Aula o sección"
              className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900"
            >
              <option value="TODAS">Todas las aulas</option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>{sec}</option>
              ))}
              <option value="Sin Asignar">Sin asignar</option>
            </select>

            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              aria-label={isAcademiaMode ? 'Examen Ranking' : 'Periodo'}
              className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-burgundy-900"
            >
              <option value="TODOS">
                {isAcademiaMode ? 'Todos los exámenes' : 'Todos los periodos'}
              </option>
              {activePeriods.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar alumno o tema..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3.5 py-3 min-h-11 text-base sm:text-sm rounded-xl border border-slate-200"
              />
            </div>
          </div>

          {coursesForCurrentGrade.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-500">No hay cursos en este grado.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {coursesForCurrentGrade.map((crs) => {
                const courseGrades = grades.filter((g) => {
                  if (g.course.trim().toLowerCase() !== crs.courseName.trim().toLowerCase()) return false;
                  const { grade, section } = extractGradeAndSection(g.gradeOrClass);
                  if (grade.toLowerCase() !== selectedGrade.toLowerCase()) return false;
                  if (selectedSection !== 'TODAS' && section.toLowerCase() !== selectedSection.toLowerCase()) {
                    return false;
                  }
                  if (selectedPeriod !== 'TODOS' && g.period && g.period !== selectedPeriod) {
                    return false;
                  }
                  if (searchQuery) {
                    const q = searchQuery.toLowerCase();
                    if (!g.userName.toLowerCase().includes(q) && !g.title.toLowerCase().includes(q)) {
                      return false;
                    }
                  }
                  return true;
                });

                return (
                  <div
                    key={crs.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="min-w-0">
                        <h4 className="text-base font-bold text-slate-900 truncate">{crs.courseName}</h4>
                        {crs.teacherName && (
                          <p className="text-xs text-slate-500 truncate">Prof. {crs.teacherName}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            setModalCourse(crs.courseName);
                            setShowGradeModal(true);
                          }}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2 min-h-10 rounded-xl transition"
                        >
                          + Nota
                        </button>
                        <button
                          onClick={() => handleDeleteCourse(crs.id, crs.courseName)}
                          className="text-slate-400 hover:text-rose-600 p-2.5 rounded-xl hover:bg-rose-50 transition"
                          title="Eliminar curso"
                          aria-label={`Eliminar curso ${crs.courseName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {courseGrades.length === 0 ? (
                      <p className="text-sm text-slate-400 py-2">Sin calificaciones.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {courseGrades.map((g) => (
                          <div
                            key={g.id}
                            className="bg-slate-50 p-3 rounded-xl flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">{g.userName}</p>
                              <p className="text-xs text-slate-500 truncate">{g.title}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {getScoreBadge(g.score)}
                              <button
                                onClick={() => handleOpenEdit(g)}
                                className="text-slate-500 hover:text-slate-900 p-2 rounded-lg hover:bg-slate-200/60 transition"
                                title="Editar"
                                aria-label="Editar nota"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteGrade(g.id, g.title)}
                                className="text-slate-400 hover:text-rose-600 p-2 rounded-lg hover:bg-rose-50 transition"
                                title="Eliminar"
                                aria-label="Eliminar nota"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA D: EXÁMENES RANKING / SIMULACROS (APARTE DE CURSOS, SOBRE 80 PREGUNTAS) */}
      {teacherViewTab === 'ranking' && canManageExams && (() => {
        const activeExamName = rankingExamSelected || academicExams[0]?.name || '';
        const rankingResults = grades
          .filter(
            (g) =>
              (g.evaluationType === 'SIMULACRO' ||
                (g.course || '').trim().toLowerCase() === 'examen ranking') &&
              (!activeExamName ||
                (g.title || g.period || '').trim().toLowerCase() ===
                  activeExamName.trim().toLowerCase())
          )
          .sort((a, b) => b.score - a.score);

        const handleSaveRankingGrades = async () => {
          if (!activeExamName) {
            alert('Primero crea o selecciona un Examen Ranking.');
            return;
          }
          const payload: any[] = [];
          for (const st of studentsInSelection) {
            const val = rankingScores[st.id];
            if (val !== undefined && val !== '') {
              const num = parseFloat(val);
              if (isNaN(num) || num < 0 || num > rankingMaxScore) {
                alert(`Puntaje inválido para ${st.name} (0 a ${rankingMaxScore}).`);
                return;
              }
              payload.push({
                userId: st.id,
                userName: st.name,
                userDni: st.dni,
                course: 'Examen Ranking',
                title: activeExamName,
                score: num,
                maxScore: rankingMaxScore,
                evaluationType: 'SIMULACRO',
                period: activeExamName,
                teacherName: currentUser?.name || 'Dirección Willman',
                feedback: `Sobre ${rankingMaxScore} preguntas`,
              });
            }
          }
          if (payload.length === 0) {
            alert('Ingresa al menos un puntaje.');
            return;
          }
          setSavingRanking(true);
          try {
            const res = await createGradesBulk(payload);
            alert(res.message || 'Puntajes del Ranking guardados.');
            setRankingScores({});
            onRefresh();
          } catch (err: any) {
            alert(err.message || 'Error al guardar puntajes');
          } finally {
            setSavingRanking(false);
          }
        };

        return (
          <div className="space-y-4">
            {/* Configuración del Examen Ranking */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900">
                  Exámenes Ranking / Simulacros
                </h3>
                <button
                  type="button"
                  onClick={() => setShowExamModal(true)}
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-2.5 text-sm min-h-11 flex items-center justify-center gap-1.5 transition"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Crear / gestionar exámenes</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={selectedGrade}
                  onChange={(e) => {
                    setSelectedGrade(e.target.value);
                    setSelectedSection('TODAS');
                  }}
                  aria-label="Ciclo o grado"
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                >
                  {academicGrades.map((g) => (
                    <option key={g.id} value={g.name}>{g.name}</option>
                  ))}
                </select>

                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  aria-label="Aula"
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                >
                  <option value="TODAS">Todas las aulas</option>
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>{sec}</option>
                  ))}
                </select>

                <select
                  value={activeExamName}
                  onChange={(e) => setRankingExamSelected(e.target.value)}
                  aria-label="Examen Ranking"
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-burgundy-900"
                >
                  {academicExams.length === 0 ? (
                    <option value="">Crea un examen primero</option>
                  ) : (
                    academicExams.map((ex) => (
                      <option key={ex.id} value={ex.name}>{ex.name}</option>
                    ))
                  )}
                </select>

                <select
                  value={rankingMaxScore}
                  onChange={(e) => setRankingMaxScore(Number(e.target.value))}
                  aria-label="Escala de puntaje"
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                >
                  <option value={80}>Sobre 80 preguntas</option>
                  <option value={100}>Sobre 100 puntos</option>
                  <option value={20}>Sobre 20 puntos</option>
                </select>
              </div>

              {/* Subir puntajes por alumno */}
              {academicExams.length === 0 ? (
                <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <Award className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-500">
                    Crea primero un Examen Ranking para registrar los puntajes sobre 80.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500">
                      Ingresar puntajes ({studentsInSelection.length} alumnos)
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveRankingGrades}
                      disabled={savingRanking || studentsInSelection.length === 0}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-4 py-2.5 text-sm min-h-11 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingRanking ? 'Guardando...' : 'Guardar Ranking'}</span>
                    </button>
                  </div>

                  {studentsInSelection.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-4">
                      No hay alumnos en este ciclo/aula.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto">
                      {studentsInSelection.map((st) => (
                        <div
                          key={st.id}
                          className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{st.name}</p>
                            <p className="text-xs text-slate-500 font-mono">DNI {st.dni}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              min="0"
                              max={rankingMaxScore}
                              step="0.5"
                              placeholder={`0-${rankingMaxScore}`}
                              value={rankingScores[st.id] || ''}
                              onChange={(e) =>
                                setRankingScores((prev) => ({ ...prev, [st.id]: e.target.value }))
                              }
                              className="w-24 text-center font-mono font-bold text-base py-2 rounded-xl border border-slate-300 bg-white"
                            />
                            <span className="text-xs font-bold text-slate-400">/{rankingMaxScore}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Cuadro de Mérito / Puestos */}
            {rankingResults.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                <h4 className="text-base font-bold text-slate-900">
                  Cuadro de Mérito — {activeExamName} ({rankingResults.length})
                </h4>
                <div className="space-y-2">
                  {rankingResults.map((rec, idx) => (
                    <div
                      key={rec.id}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-lg font-mono font-black text-sm flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-lionGold-500 text-burgundy-950'
                              : idx <= 2
                              ? 'bg-burgundy-900 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{rec.userName}</p>
                          <p className="text-xs text-slate-500 truncate">{rec.gradeOrClass}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-black text-sm bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-burgundy-900">
                          {rec.score} / {rec.maxScore || 80}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteGrade(rec.id, rec.title)}
                          aria-label="Eliminar resultado"
                          className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Modal Individual */}
      {showGradeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Calificar alumno</h3>
              <button
                type="button"
                onClick={() => setShowGradeModal(false)}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitGrade} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Curso</label>
                <select
                  value={modalCourse}
                  onChange={(e) => setModalCourse(e.target.value)}
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900 focus:outline-none focus:border-burgundy-800"
                >
                  {coursesForCurrentGrade.map((c) => (
                    <option key={c.id} value={c.courseName}>{c.courseName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Alumno</label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  required
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900 focus:outline-none focus:border-burgundy-800"
                >
                  <option value="">Selecciona alumno...</option>
                  {studentsInSelection.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.dni})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Tipo</label>
                  <select
                    value={evaluationType}
                    onChange={(e) => setEvaluationType(e.target.value as any)}
                    className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-slate-900 focus:outline-none focus:border-burgundy-800"
                  >
                    <option value="PRACTICA">Práctica</option>
                    <option value="EXAMEN_PARCIAL">Examen mensual</option>
                    <option value="EXAMEN_FINAL">Examen bimestral</option>
                    <option value="TAREA">Tarea</option>
                    <option value="SIMULACRO">Simulacro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Nota (0-20)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="20"
                    required
                    placeholder="0-20"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    className="w-full text-base font-mono font-black border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white text-center text-burgundy-950 focus:outline-none focus:border-burgundy-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Tema</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Polinomios"
                  value={evaluationTitle}
                  onChange={(e) => setEvaluationTitle(e.target.value)}
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 focus:outline-none focus:border-burgundy-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Observación (opcional)</label>
                <input
                  type="text"
                  placeholder="Comentario breve..."
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 focus:outline-none focus:border-burgundy-800"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowGradeModal(false)}
                  className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingGrade}
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition disabled:opacity-50"
                >
                  {savingGrade ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edición Directa */}
      {editingGrade && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-sm w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">Editar nota</h3>
                <p className="text-xs text-slate-500 truncate">{editingGrade.userName} • {editingGrade.course}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingGrade(null)}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Tema</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Nota (0-20)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="20"
                    required
                    value={editScore}
                    onChange={(e) => setEditScore(e.target.value)}
                    className="w-full text-base font-mono font-bold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 text-center"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {isAcademiaMode ? 'Examen' : 'Periodo'}
                  </label>
                  <select
                    value={editPeriod}
                    onChange={(e) => setEditPeriod(e.target.value)}
                    className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3 py-3 min-h-11 bg-white"
                  >
                    {editPeriod && !activePeriods.includes(editPeriod) && (
                      <option value={editPeriod}>{editPeriod}</option>
                    )}
                    {isAcademiaMode && !activePeriods.includes('Práctica de curso') && editPeriod !== 'Práctica de curso' && (
                      <option value="Práctica de curso">Práctica de curso</option>
                    )}
                    {activePeriods.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Observación</label>
                <input
                  type="text"
                  value={editFeedback}
                  onChange={(e) => setEditFeedback(e.target.value)}
                  placeholder="Comentario opcional..."
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingGrade(null)}
                  className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition disabled:opacity-50"
                >
                  {savingEdit ? 'Guardando...' : 'Actualizar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Gestión de Exámenes Ranking / Simulacros (solo Dirección / Coordinación) */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Exámenes y Simulacros</h3>
              <button
                type="button"
                onClick={() => setShowExamModal(false)}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nombre del examen</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Examen Ranking 1"
                  value={newExamName}
                  onChange={(e) => setNewExamName(e.target.value)}
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Tipo</label>
                  <select
                    value={newExamType}
                    onChange={(e) => setNewExamType(e.target.value)}
                    className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3 py-3 min-h-11 bg-white"
                  >
                    <option value="RANKING">Examen Ranking</option>
                    <option value="SIMULACRO">Simulacro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={newExamDate}
                    onChange={(e) => setNewExamDate(e.target.value)}
                    className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3 py-3 min-h-11 bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingExam}
                className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition disabled:opacity-50"
              >
                {savingExam ? 'Creando...' : 'Crear examen'}
              </button>
            </form>

            <div className="border-t border-slate-100 pt-3 space-y-2">
              <p className="text-xs font-bold text-slate-500">Exámenes registrados ({academicExams.length})</p>
              {academicExams.length === 0 ? (
                <p className="text-sm text-slate-400 py-3 text-center">No hay exámenes creados.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {academicExams.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{ex.name}</p>
                        <p className="text-xs text-slate-500">
                          {ex.examType === 'SIMULACRO' ? 'Simulacro' : 'Ranking'}
                          {ex.examDate ? ` • ${ex.examDate}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteExam(ex.id, ex.name)}
                        aria-label={`Eliminar ${ex.name}`}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-white transition shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Nuevo Curso */}
      {showCourseModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-sm w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 truncate">Nuevo curso</h3>
              <button
                type="button"
                onClick={() => setShowCourseModal(false)}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nombre del curso</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Álgebra"
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Profesor (opcional)</label>
                <input
                  type="text"
                  placeholder="Ej: Lic. Carlos Morales"
                  value={newCourseTeacher}
                  onChange={(e) => setNewCourseTeacher(e.target.value)}
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCourseModal(false)}
                  className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition disabled:opacity-50"
                >
                  {savingCourse ? 'Creando...' : 'Crear curso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
