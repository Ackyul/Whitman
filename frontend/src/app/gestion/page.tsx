'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWhitman } from '../../context/WhitmanContext';
import {
  fetchAcademicClasses,
  fetchAcademicGradesApi,
  createAcademicGradeApi,
  deleteAcademicGradeApi,
  enrollStudentApi,
  bulkEnrollStudentsApi,
  createStaffApi,
  createAcademicClassApi,
  deleteAcademicClassApi,
  moveStudentClassApi,
  autoBalanceStudentsApi,
  fetchCoursesApi,
  createCourseApi,
  createCoursesBulkApi,
  updateCourseApi,
  deleteCourseApi,
  checkGestionAccessApi,
  fetchGestionAccessListApi,
  addGestionAccessEmailApi,
  removeGestionAccessEmailApi,
  GestionAccessItem,
} from '../../lib/api';
import { AcademicClass, EducationLevel, HierarchyLevel, User, Course } from '../../types';
import {
  GraduationCap,
  Users,
  UserPlus,
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Building,
  Check,
  Lock,
  ShieldCheck,
  Layers,
  Sparkles,
  Shuffle,
  Plus,
  Trash2,
  ArrowRightLeft,
  School,
  Clock,
  ArrowRight,
  ArrowLeft,
  LogOut,
  BookOpen,
  Search,
  X,
  IdCard,
  Pencil,
} from 'lucide-react';
import { StudentCardModal } from '../../components/StudentCardModal';
import { StudentBulkCardModal } from '../../components/StudentBulkCardModal';

interface GoogleAdminProfile {
  email: string;
  name: string;
  picture?: string;
}

export default function GestionAcademicaPage() {
  const router = useRouter();
  const { users, currentUser, refreshData } = useWhitman();
  const [activeTab, setActiveTab] = useState<'individual' | 'classes' | 'staff' | 'courses' | 'bulk'>('individual');

  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Carnets estudiantiles
  const [selectedStudentForCard, setSelectedStudentForCard] = useState<User | null>(null);
  const [bulkCardStudents, setBulkCardStudents] = useState<User[] | null>(null);
  const [bulkCardTitle, setBulkCardTitle] = useState<string>('');

  // Modal ver alumnos de un aula + cambio masivo de aula
  const [viewClassModal, setViewClassModal] = useState<AcademicClass | null>(null);
  const [viewClassSearch, setViewClassSearch] = useState('');
  const [bulkMoveStudentIds, setBulkMoveStudentIds] = useState<string[]>([]);
  const [bulkMoveTargetClass, setBulkMoveTargetClass] = useState('');
  const [bulkMoving, setBulkMoving] = useState(false);

  // Modal editar curso (nombre y docente asignado)
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editCourseName, setEditCourseName] = useState('');
  const [editCourseTeacher, setEditCourseTeacher] = useState('');
  const [savingCourseEdit, setSavingCourseEdit] = useState(false);

  // --- SEGURIDAD: ACCESO POR CORREO AUTORIZADO (MAESTRO + CORREOS PERMITIDOS EN BD) ---
  const AUTHORIZED_ADMIN_EMAIL = '949237217yoshua@gmail.com';

  const [googleAdmin, setGoogleAdmin] = useState<GoogleAdminProfile | null>(null);
  const [googleClientId] = useState<string>(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '213494948984-lb44lfqtdpujebr0osd34dgjmdq46c5l.apps.googleusercontent.com'
  );
  const [googleBtnRendered, setGoogleBtnRendered] = useState(false);
  const [dbEmailAllowed, setDbEmailAllowed] = useState(false);
  const [manualLocked, setManualLocked] = useState(false);

  // Gestión de correos autorizados (solo visible para el administrador principal)
  const [showAccessModal, setShowAccessModal] = useState(false);
  const [allowedEmails, setAllowedEmails] = useState<GestionAccessItem[]>([]);
  const [newAccessEmail, setNewAccessEmail] = useState('');
  const [newAccessName, setNewAccessName] = useState('');
  const [savingAccess, setSavingAccess] = useState(false);

  const isMasterAdmin = Boolean(
    !manualLocked &&
      ((currentUser?.email && currentUser.email.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL) ||
        (googleAdmin?.email && googleAdmin.email.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL))
  );

  const hasAccess = !manualLocked && (isMasterAdmin || dbEmailAllowed);

  // Alumnos y padres nunca deben ver la pantalla de Gestión (redirigir a su inicio)
  useEffect(() => {
    if (currentUser && (currentUser.role === 'ALUMNO' || currentUser.role === 'PADRE') && !hasAccess) {
      router.replace('/dashboard');
    }
  }, [currentUser, hasAccess, router]);

  const loadAllowedEmails = async () => {
    const list = await fetchGestionAccessListApi();
    setAllowedEmails(list);
  };

  // Cargar sesión de Google guardada y verificar si sigue autorizada en BD
  useEffect(() => {
    let active = true;
    try {
      const savedGoogle = localStorage.getItem('whitman_google_admin_session');
      if (savedGoogle) {
        const parsed = JSON.parse(savedGoogle);
        const gEmail = (parsed?.email || '').toLowerCase().trim();
        if (gEmail === AUTHORIZED_ADMIN_EMAIL) {
          setGoogleAdmin(parsed);
          setDbEmailAllowed(true);
        } else if (gEmail) {
          checkGestionAccessApi(gEmail).then((check) => {
            if (!active) return;
            if (check.allowed) {
              setGoogleAdmin(parsed);
              setDbEmailAllowed(true);
            } else {
              localStorage.removeItem('whitman_google_admin_session');
            }
          });
        }
      }
    } catch (e) {
      console.warn('Error al leer sesión de Google:', e);
    }
    return () => {
      active = false;
    };
  }, []);

  // También verificar si el correo del usuario logueado tiene acceso en BD
  useEffect(() => {
    const uEmail = (currentUser?.email || '').toLowerCase().trim();
    if (!uEmail) return;
    if (uEmail === AUTHORIZED_ADMIN_EMAIL) {
      setDbEmailAllowed(true);
      return;
    }
    let active = true;
    checkGestionAccessApi(uEmail).then((res) => {
      if (active && res.allowed) setDbEmailAllowed(true);
    });
    return () => {
      active = false;
    };
  }, [currentUser?.email]);

  const handleAddAccessEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccessEmail.trim()) return;
    setSavingAccess(true);
    try {
      const res = await addGestionAccessEmailApi(newAccessEmail.trim(), newAccessName.trim());
      notify('success', res.message || 'Correo autorizado.');
      setNewAccessEmail('');
      setNewAccessName('');
      await loadAllowedEmails();
    } catch (err: any) {
      notify('error', err.message || 'Error al agregar correo');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleRemoveAccessEmail = async (email: string) => {
    if (!confirm(`¿Quitar acceso a Gestión a ${email}?`)) return;
    try {
      const res = await removeGestionAccessEmailApi(email);
      notify('success', res.message || 'Acceso revocado.');
      await loadAllowedEmails();
    } catch (err: any) {
      notify('error', err.message || 'Error al revocar acceso');
    }
  };

  // Cargar Google GSI e inicializar renderButton y prompt
  useEffect(() => {
    if (hasAccess || googleAdmin) return;

    let isMounted = true;

    const setupGoogle = () => {
      const google = (window as any).google;
      if (!google?.accounts?.id) return false;

      try {
        google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredentialResponse,
          auto_select: false,
        });

        const container = document.getElementById('googleSignInBtnContainer');
        if (container) {
          container.innerHTML = '';
          google.accounts.id.renderButton(container, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            shape: 'pill',
            width: 280,
          });
          if (isMounted) setGoogleBtnRendered(true);
        }

        try {
          google.accounts.id.prompt();
        } catch {}

        return true;
      } catch (e) {
        console.warn('Error inicializando Google Auth:', e);
        return false;
      }
    };

    if (setupGoogle()) return;

    // Si aún no está window.google, cargar el script
    let script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]') as HTMLScriptElement;
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }

    script.onload = () => {
      setupGoogle();
    };

    const interval = setInterval(() => {
      if (setupGoogle()) {
        clearInterval(interval);
      }
    }, 400);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [hasAccess, googleAdmin, googleClientId]);

  const handleCustomGoogleLogin = () => {
    const google = (window as any).google;
    if (google?.accounts?.oauth2) {
      try {
        const tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'email profile openid',
          callback: async (tokenResponse: any) => {
            if (tokenResponse?.access_token) {
              try {
                const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                });
                const info = await res.json();
                const email = (info.email || '').toLowerCase().trim();
                const accessCheck = await checkGestionAccessApi(email);
                if (!accessCheck.allowed) {
                  notify('error', 'Acceso denegado: esta cuenta de Google no está autorizada para Gestión.');
                  return;
                }
                const profile: GoogleAdminProfile = {
                  email: info.email,
                  name: info.name || 'Administrador',
                  picture: info.picture,
                };
                setGoogleAdmin(profile);
                setDbEmailAllowed(true);
                setManualLocked(false);
                localStorage.setItem('whitman_google_admin_session', JSON.stringify(profile));
                notify('success', `¡Bienvenido! Acceso verificado.`);
              } catch (err: any) {
                notify('error', 'Error al obtener datos de Google.');
              }
            }
          },
        });
        tokenClient.requestAccessToken();
        return;
      } catch (err) {
        console.warn('Token client error:', err);
      }
    }

    if (google?.accounts?.id) {
      google.accounts.id.prompt();
    } else {
      notify('error', 'Cargando servicio de Google... Intenta de nuevo en unos segundos.');
    }
  };

  const handleGoogleCredentialResponse = async (response: any) => {
    try {
      const base64Url = response.credential.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const payload = JSON.parse(jsonPayload);
      const email = (payload.email || '').toLowerCase().trim();

      const accessCheck = await checkGestionAccessApi(email);
      if (!accessCheck.allowed) {
        notify(
          'error',
          'Acceso denegado: esta cuenta de Google no está autorizada para Gestión.'
        );
        return;
      }

      const profile: GoogleAdminProfile = {
        email: payload.email,
        name: payload.name || payload.given_name || 'Administrador',
        picture: payload.picture,
      };

      setGoogleAdmin(profile);
      setDbEmailAllowed(true);
      setManualLocked(false);
      localStorage.setItem('whitman_google_admin_session', JSON.stringify(profile));
      notify('success', `¡Bienvenido! Acceso verificado.`);
    } catch (err) {
      console.error('Error decodificando credencial de Google:', err);
      notify('error', 'Error al procesar la autenticación de Google.');
    }
  };

  const handleLogoutGoogle = () => {
    setGoogleAdmin(null);
    setDbEmailAllowed(false);
    setGoogleBtnRendered(false);
    setManualLocked(true);
    localStorage.removeItem('whitman_google_admin_session');
    notify('success', 'Sesión de seguridad de Google cerrada.');
  };

  // 1. Estado Formulario Alumno (Matrícula en Grado)
  const [studentForm, setStudentForm] = useState({
    dni: '',
    name: '',
    level: 'PRIMARIA' as EducationLevel,
    grade: '',
    phone: '',
    password: '',
    // Datos de la Madre
    motherDni: '',
    motherName: '',
    motherPhone: '',
    // Datos del Padre
    fatherDni: '',
    fatherName: '',
    fatherPhone: '',
    // Apoderado Legal / Tutor
    hasSeparateGuardian: false,
    parentDni: '',
    parentName: '',
    parentPhone: '',
    parentRelationship: 'Tutor Legal',
  });
  const [lastEnrolledStudent, setLastEnrolledStudent] = useState<User | null>(null);

  // 2. Estado para pestaña de Grados y Aulas (Directo de Neon DB)
  const [gradesList, setGradesList] = useState<Array<{ id: string; name: string; level: string }>>([]);

  const [isCreatingGrade, setIsCreatingGrade] = useState(false);
  const [newGradeName, setNewGradeName] = useState('');
  const [newGradeLevel, setNewGradeLevel] = useState<'PRIMARIA' | 'SECUNDARIA' | 'ACADEMIA'>('PRIMARIA');

  const [selectedLevelFilter, setSelectedLevelFilter] = useState<'TODOS' | 'PRIMARIA' | 'SECUNDARIA' | 'ACADEMIA'>('TODOS');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [isCreatingClass, setIsCreatingClass] = useState(false);
  const [redistributeAll, setRedistributeAll] = useState(false);
  const [newClassForm, setNewClassForm] = useState({
    section: '',
    shift: 'MAÑANA' as 'MAÑANA' | 'TARDE',
    capacity: 35,
    classroomNumber: '',
  });

  // Estado para Modal de Añadir Alumnos a un Aula Específica
  const [assignModalClass, setAssignModalClass] = useState<AcademicClass | null>(null);
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [assignScopeFilter, setAssignScopeFilter] = useState<'GRADE' | 'UNASSIGNED' | 'ALL'>('GRADE');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [assigningLoading, setAssigningLoading] = useState(false);

  // 3. Estado Formulario Docente
  const [staffForm, setStaffForm] = useState({
    dni: '',
    name: '',
    email: '',
    hierarchy: 'PROFESOR' as HierarchyLevel,
    hierarchyTitle: 'Profesor(a)',
    level: 'SECUNDARIA' as EducationLevel,
    gradeOrClass: 'Matemática y Ciencias',
    phone: '',
    password: '',
  });

  // 4. Estado Carga Masiva
  const [rawCsvText, setRawCsvText] = useState('');
  const [parsedStudents, setParsedStudents] = useState<Array<any>>([]);
  const [bulkStatus, setBulkStatus] = useState<string | null>(null);

  // --- ESTADOS Y HANDLERS PARA TAB 4: CREACIÓN Y GESTIÓN DE CURSOS ---
  const [courseTabLevel, setCourseTabLevel] = useState<'SECUNDARIA' | 'PRIMARIA' | 'ACADEMIA'>('SECUNDARIA');
  const [courseTabGrade, setCourseTabGrade] = useState<string>('');
  const [courseTabList, setCourseTabList] = useState<Course[]>([]);
  const [courseTabLoading, setCourseTabLoading] = useState(false);

  // Formulario individual
  const [courseCodePrefix, setCourseCodePrefix] = useState(''); // ej. "Mate 1", "7 CyT"
  const [courseSubjectName, setCourseSubjectName] = useState(''); // ej. "Aritmética", "Física 1"
  const [courseTeacherSelected, setCourseTeacherSelected] = useState('');

  // Carga masiva en bloque
  const [bulkCoursesText, setBulkCoursesText] = useState('');
  const [bulkCoursesLoading, setBulkCoursesLoading] = useState(false);

  const loadCoursesForCourseTab = async (gradeName: string) => {
    if (!gradeName) return;
    setCourseTabLoading(true);
    try {
      const crs = await fetchCoursesApi(gradeName);
      setCourseTabList(crs || []);
    } catch (e) {
      console.warn('Error cargando cursos en pestaña cursos:', e);
    } finally {
      setCourseTabLoading(false);
    }
  };

  useEffect(() => {
    if (courseTabGrade) {
      loadCoursesForCourseTab(courseTabGrade);
    }
  }, [courseTabGrade]);

  const handleAddSingleCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const prefix = courseCodePrefix.trim();
    const subject = courseSubjectName.trim();
    if (!subject && !prefix) {
      notify('error', 'Por favor ingresa el nombre de la asignatura.');
      return;
    }

    let fullCourseName = '';
    if (prefix && subject) {
      fullCourseName = `${prefix} (${subject})`;
    } else {
      fullCourseName = prefix || subject;
    }

    try {
      await createCourseApi({
        gradeName: courseTabGrade,
        courseName: fullCourseName,
        level: courseTabLevel,
        teacherName: courseTeacherSelected || undefined,
      });
      notify('success', `¡Curso "${fullCourseName}" creado para ${courseTabGrade}!`);
      setCourseCodePrefix('');
      setCourseSubjectName('');
      setCourseTeacherSelected('');
      loadCoursesForCourseTab(courseTabGrade);
      loadCoursesForSelectedGrade(courseTabGrade);
    } catch (err: any) {
      notify('error', err.message || 'Error al crear curso');
    }
  };

  const handleAddBulkCourses = async (customList?: string[]) => {
    let lines: string[] = [];
    if (customList && customList.length > 0) {
      lines = customList;
    } else {
      lines = bulkCoursesText
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
    }

    if (lines.length === 0) {
      notify('error', 'Escribe al menos un nombre de curso o asignatura en el campo de texto.');
      return;
    }

    setBulkCoursesLoading(true);
    try {
      const res = await createCoursesBulkApi({
        gradeName: courseTabGrade,
        courses: lines,
        level: courseTabLevel,
      });
      notify('success', res.message || `¡Cursos añadidos a ${courseTabGrade}!`);
      setBulkCoursesText('');
      loadCoursesForCourseTab(courseTabGrade);
      loadCoursesForSelectedGrade(courseTabGrade);
    } catch (err: any) {
      notify('error', err.message || 'Error al crear cursos en lote');
    } finally {
      setBulkCoursesLoading(false);
    }
  };

  const handleDeleteCourseFromTab = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar el curso "${name}" de ${courseTabGrade}?`)) return;
    try {
      await deleteCourseApi(id);
      notify('success', `Curso eliminado de ${courseTabGrade}`);
      loadCoursesForCourseTab(courseTabGrade);
      loadCoursesForSelectedGrade(courseTabGrade);
    } catch (err: any) {
      notify('error', err.message || 'Error al eliminar curso');
    }
  };

  // 5. Estado Cursos del Grado
  const [coursesOfGrade, setCoursesOfGrade] = useState<Course[]>([]);
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [newGradeCourseName, setNewGradeCourseName] = useState('');

  const loadCoursesForSelectedGrade = async (gradeName: string) => {
    if (!gradeName) return;
    try {
      const crs = await fetchCoursesApi(gradeName);
      setCoursesOfGrade(crs);
    } catch (e) {
      console.warn('Error cargando cursos del grado:', e);
    }
  };

  useEffect(() => {
    if (selectedGrade) {
      loadCoursesForSelectedGrade(selectedGrade);
    }
  }, [selectedGrade]);

  const handleAddCourseToGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGradeCourseName.trim() || !selectedGrade) return;
    const lvl = getLevelForGrade(selectedGrade);
    try {
      await createCourseApi({
        gradeName: selectedGrade,
        courseName: newGradeCourseName.trim(),
        level: lvl,
      });
      notify('success', `¡Curso "${newGradeCourseName.trim()}" añadido a ${selectedGrade}!`);
      setNewGradeCourseName('');
      setIsAddingCourse(false);
      loadCoursesForSelectedGrade(selectedGrade);
    } catch (err: any) {
      notify('error', err.message || 'Error al añadir curso');
    }
  };

  const handleDeleteCourseFromGrade = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar el curso "${name}" de ${selectedGrade}?`)) return;
    try {
      await deleteCourseApi(id);
      notify('success', `Curso eliminado de ${selectedGrade}`);
      loadCoursesForSelectedGrade(selectedGrade);
    } catch (err: any) {
      notify('error', err.message || 'Error al eliminar curso');
    }
  };

  // Cargar Grados dinámicos directamente desde Neon DB
  const loadGrades = async () => {
    try {
      const g = await fetchAcademicGradesApi();
      if (g) {
        setGradesList(g);
        if (g.length > 0) {
          setSelectedGrade((prev) => {
            const exists = g.some((x) => x.name === prev);
            return exists ? prev : g[0].name;
          });
          setCourseTabGrade((prev) => {
            const exists = g.some((x) => x.name === prev);
            return exists ? prev : g[0].name;
          });
          setStudentForm((prev) => ({
            ...prev,
            grade: prev.grade || g[0].name,
          }));
        } else {
          setSelectedGrade('');
          setCourseTabGrade('');
          setStudentForm((prev) => ({
            ...prev,
            grade: '',
          }));
        }
      }
    } catch (e) {
      console.warn('Error cargando grados desde Neon:', e);
    }
  };

  // Cargar Aulas directamente desde Neon DB (Colegio y Academia)
  const loadAcademicClasses = async () => {
    try {
      const cls = await fetchAcademicClasses();
      if (cls) {
        setClasses(cls);
      }
    } catch (e) {
      console.warn('Error cargando aulas desde Neon:', e);
    }
  };

  useEffect(() => {
    if (!hasAccess) return;
    loadGrades();
    loadAcademicClasses();
    refreshData();
  }, [hasAccess, googleAdmin?.email, currentUser?.id]);

  // --- CREAR GRADO EN NEON DB ---
  const handleCreateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newGradeName.trim();
    if (!cleanName) {
      notify('error', 'El nombre del grado es obligatorio (ej: Inicial 5 años, 1ro Primaria).');
      return;
    }
    setLoading(true);
    try {
      const res = await createAcademicGradeApi(cleanName, newGradeLevel);
      notify('success', res.message || `¡Grado "${cleanName}" creado correctamente!`);
      setIsCreatingGrade(false);
      setNewGradeName('');
      await loadGrades();
      setSelectedGrade(cleanName);
    } catch (err: any) {
      notify('error', err.message || 'Error al crear grado');
    } finally {
      setLoading(false);
    }
  };

  // --- ELIMINAR GRADO O CICLO EN NEON DB ---
  const handleDeleteGrade = async (gradeNameToDelete: string) => {
    if (!confirm(`¿Estás seguro de eliminar "${gradeNameToDelete}"? Esta acción borrará también sus aulas asociadas en la base de datos.`)) {
      return;
    }
    setLoading(true);
    try {
      const res = await deleteAcademicGradeApi(undefined, gradeNameToDelete);
      notify('success', res.message || `"${gradeNameToDelete}" eliminado de la base de datos.`);
      await loadGrades();
      await loadAcademicClasses();
      const remaining = gradesList.filter((g) => g.name !== gradeNameToDelete);
      if (remaining.length > 0) {
        setSelectedGrade(remaining[0].name);
      } else {
        setSelectedGrade('');
      }
    } catch (err: any) {
      notify('error', err.message || 'Error al eliminar grado.');
    } finally {
      setLoading(false);
    }
  };

  // --- ELIMINAR TODOS LOS GRADOS Y AULAS EN NEON DB ---
  const handleDeleteAllGrades = async () => {
    if (!confirm('¿Estás seguro de eliminar TODOS los grados y aulas de la base de datos? Esta acción dejará la base de datos completamente vacía.')) {
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/academic/grades?all=true', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        notify('success', 'Todos los grados y aulas han sido eliminados de la base de datos.');
        await loadGrades();
        await loadAcademicClasses();
        setSelectedGrade('');
        setCourseTabGrade('');
      } else {
        notify('error', data.message || 'Error al vaciar grados');
      }
    } catch (err: any) {
      notify('error', err.message || 'Error al conectar con la base de datos');
    } finally {
      setLoading(false);
    }
  };

  const notify = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5500);
  };

  // Helper para deducir el nivel de un grado (Colegio: Primaria o Secundaria, o Academia)
  const getLevelForGrade = (gradeName: string): EducationLevel => {
    const found = gradesList.find((g) => g.name.toLowerCase() === gradeName.toLowerCase());
    if (found && (found.level === 'PRIMARIA' || found.level === 'SECUNDARIA' || found.level === 'ACADEMIA')) {
      return found.level as EducationLevel;
    }
    const lower = gradeName.toLowerCase();
    if (lower.includes('prim')) return 'PRIMARIA';
    if (lower.includes('acad') || lower.includes('ciclo') || lower.includes('uni') || lower.includes('san marcos') || lower.includes('repaso')) return 'ACADEMIA';
    return 'SECUNDARIA';
  };

  // --- MATRÍCULA INDIVIDUAL (Madre, Padre y/o Apoderado) ---
  const handleEnrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!studentForm.dni || !studentForm.name) {
      notify(
        'error',
        'El DNI del alumno y nombre completo son obligatorios.'
      );
      return;
    }

    setLoading(true);
    try {
      const isAcademiaLater =
        studentForm.level === 'ACADEMIA' &&
        (studentForm.grade === 'ASIGNAR_LUEGO' || !studentForm.grade);

      const payload = {
        ...studentForm,
        gradeOrClass: isAcademiaLater
          ? 'Academia - Por Asignar'
          : `${studentForm.grade} - Sin Asignar`,
      };
      const res = await enrollStudentApi(payload);
      notify('success', `¡Matrícula exitosa! ${res.message || 'Alumno registrado en la base de datos'}`);
      if (res.data?.user) {
        setLastEnrolledStudent(res.data.user);
      }
      refreshData();
      setStudentForm((prev) => ({
        ...prev,
        dni: '',
        name: '',
        phone: '',
        password: '',
        motherDni: '',
        motherName: '',
        motherPhone: '',
        fatherDni: '',
        fatherName: '',
        fatherPhone: '',
        parentDni: '',
        parentName: '',
        parentPhone: '',
        hasSeparateGuardian: false,
      }));
    } catch (err: any) {
      notify('error', err.message || 'Error al matricular alumno');
    } finally {
      setLoading(false);
    }
  };

  // --- CREAR NUEVA AULA / SECCIÓN EN NEON ---
  const handleCreateNewClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassForm.section.trim()) {
      notify('error', 'El nombre de la sección o aula es obligatorio (ej: Sección A, Alfa, Beta).');
      return;
    }

    setLoading(true);
    try {
      const lvl = getLevelForGrade(selectedGrade);
      const res = await createAcademicClassApi({
        grade: selectedGrade,
        section: newClassForm.section.trim(),
        name: `${selectedGrade} - ${newClassForm.section.trim()}`,
        level: lvl,
        shift: newClassForm.shift,
        capacity: Number(newClassForm.capacity) || 35,
        classroomNumber: newClassForm.classroomNumber.trim() || undefined,
      });

      notify('success', res.message || `¡Aula creada para ${selectedGrade}!`);
      setIsCreatingClass(false);
      setNewClassForm({
        section: '',
        shift: 'MAÑANA',
        capacity: 35,
        classroomNumber: '',
      });
      await loadAcademicClasses();
    } catch (err: any) {
      notify('error', err.message || 'Error al crear aula');
    } finally {
      setLoading(false);
    }
  };

  // --- ELIMINAR AULA ---
  const handleDeleteClass = async (classId: string, className: string) => {
    if (!confirm(`¿Estás seguro de eliminar el aula "${className}"?`)) return;
    setLoading(true);
    try {
      await deleteAcademicClassApi(classId);
      notify('success', `Aula "${className}" eliminada.`);
      await loadAcademicClasses();
    } catch (err: any) {
      notify('error', err.message || 'Error al eliminar aula');
    } finally {
      setLoading(false);
    }
  };

  // --- MOVER ALUMNO A OTRA CLASE O SIN ASIGNAR ---
  const handleMoveStudent = async (studentId: string, studentName: string, newGradeOrClass: string) => {
    try {
      await moveStudentClassApi(studentId, newGradeOrClass);
      notify('success', `✓ ${studentName} asignado a: ${newGradeOrClass}`);
      refreshData();
    } catch (err: any) {
      notify('error', err.message || 'Error al mover alumno');
    }
  };

  // --- ASIGNAR ALUMNO INDIVIDUAL O EN GRUPO DIRECTAMENTE AL AULA DESDE EL MODAL ---
  const handleAssignSingleStudentToClass = async (student: User, targetClass: AcademicClass) => {
    setAssigningLoading(true);
    try {
      await moveStudentClassApi(student.id, targetClass.name);
      notify('success', `✓ ${student.name} asignado(a) correctamente a ${targetClass.name}`);
      refreshData();
    } catch (err: any) {
      notify('error', err.message || 'Error al asignar alumno');
    } finally {
      setAssigningLoading(false);
    }
  };

  const handleAssignSelectedStudentsToClass = async (targetClass: AcademicClass) => {
    if (selectedStudentIds.length === 0) return;
    setAssigningLoading(true);
    try {
      let count = 0;
      for (const id of selectedStudentIds) {
        await moveStudentClassApi(id, targetClass.name);
        count++;
      }
      notify('success', `¡${count} alumno(s) asignado(s) exitosamente a ${targetClass.name}!`);
      setSelectedStudentIds([]);
      refreshData();
    } catch (err: any) {
      notify('error', err.message || 'Error al asignar alumnos');
    } finally {
      setAssigningLoading(false);
    }
  };

  // --- MEZCLA / BALANCEO AUTOMÁTICO DE ALUMNOS ---
  const handleAutoBalance = async () => {
    const lvl = getLevelForGrade(selectedGrade);
    const classesForThisGrade = classes.filter(
      (c) => c.grade.toLowerCase() === selectedGrade.toLowerCase() && c.active !== false
    );

    if (classesForThisGrade.length === 0) {
      notify(
        'error',
        `No hay aulas creadas para ${selectedGrade}. Primero crea al menos 2 aulas (ej: Sección A y Sección B) con el botón "+ Crear Aula".`
      );
      return;
    }

    setLoading(true);
    try {
      const res = await autoBalanceStudentsApi(selectedGrade, lvl, redistributeAll);
      notify('success', res.message || '¡Mezcla y balanceo completado con éxito!');
      refreshData();
    } catch (err: any) {
      notify('error', err.message || 'Error al balancear aulas');
    } finally {
      setLoading(false);
    }
  };

  // --- CREAR DOCENTE ---
  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.dni || !staffForm.name) {
      notify('error', 'DNI y Nombre son obligatorios para el personal.');
      return;
    }

    setLoading(true);
    try {
      const res = await createStaffApi(staffForm);
      notify('success', res.message || '¡Personal registrado exitosamente en Neon DB!');
      refreshData();
      setStaffForm({
        dni: '',
        name: '',
        email: '',
        hierarchy: 'PROFESOR',
        hierarchyTitle: 'Profesor(a)',
        level: 'SECUNDARIA',
        gradeOrClass: 'Matemática y Ciencias',
        phone: '',
        password: '',
      });
    } catch (err: any) {
      notify('error', err.message || 'Error al registrar personal');
    } finally {
      setLoading(false);
    }
  };

  // --- PARSEAR CSV / EXCEL ---
  const handleParseCsv = (text: string) => {
    setRawCsvText(text);
    if (!text.trim()) {
      setParsedStudents([]);
      return;
    }

    const lines = text.trim().split(/\r?\n/);
    const parsed: any[] = [];

    lines.forEach((line, idx) => {
      if (idx === 0 && line.toUpperCase().includes('DNI')) return;

      const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
      const parts = line.split(delimiter).map((p) => p.trim().replace(/^["']|["']$/g, ''));

      if (parts.length >= 3) {
        const dni = parts[0];
        const name = parts[1];
        let levelRaw = (parts[2] || 'SECUNDARIA').toUpperCase();
        let level: EducationLevel = levelRaw.includes('PRIM')
          ? 'PRIMARIA'
          : levelRaw.includes('ACAD')
          ? 'ACADEMIA'
          : 'SECUNDARIA';

        // Si no se especificó aula, o dice "Sin Asignar", se matricula como Sin Asignar / Por Asignar
        let gradeOrClass = parts[3];
        if (!gradeOrClass || gradeOrClass.toLowerCase().includes('asignar')) {
          gradeOrClass =
            level === 'ACADEMIA'
              ? 'Academia - Por Asignar'
              : `${level === 'PRIMARIA' ? 'Primaria' : 'Secundaria'} - Sin Asignar`;
        } else if (!gradeOrClass.includes(' - ')) {
          gradeOrClass = `${gradeOrClass} - Sin Asignar`;
        }

        const parentDni = parts[4] || '';
        const parentName = parts[5] || '';
        const phone = parts[6] || '';
        const parentPhone = parts[7] || phone;

        parsed.push({
          dni,
          name,
          level,
          gradeOrClass,
          parentDni,
          parentName,
          phone,
          parentPhone,
        });
      }
    });

    setParsedStudents(parsed);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      handleParseCsv(content);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleExecuteBulkEnroll = async () => {
    if (parsedStudents.length === 0) {
      notify('error', 'No hay registros válidos para importar.');
      return;
    }

    setLoading(true);
    setBulkStatus('Subiendo y matriculando alumnos en Neon PostgreSQL...');

    try {
      const res = await bulkEnrollStudentsApi(parsedStudents);
      notify('success', `🎉 ¡Éxito! ${res.enrolledCount} alumnos matriculados y sincronizados en la base de datos.`);
      setBulkStatus(`Completado: ${res.enrolledCount} alumnos matriculados.`);
      setParsedStudents([]);
      setRawCsvText('');
      refreshData();
    } catch (err: any) {
      notify('error', err.message || 'Error en carga masiva.');
      setBulkStatus(null);
    } finally {
      setLoading(false);
    }
  };

  const downloadSampleCsv = () => {
    const csvContent =
      'DNI,Nombre Completo,Nivel,Grado o Aula (Opcional),DNI Apoderado,Nombre Apoderado,Celular\n' +
      '78123001,Alonso Ramos Flores,PRIMARIA,3ro Primaria,40119901,Don Pedro Ramos,991001122\n' +
      '78123002,Mariana Salas Cuadros,PRIMARIA,3ro Primaria,40119902,Sra. Elena Cuadros,991001133\n' +
      '75123001,Bryan Mendoza Ortiz,SECUNDARIA,5to Secundaria - Alfa,40119903,Don Julio Mendoza,991001144\n' +
      '75123002,Andrea Carpio Luna,SECUNDARIA,3ro Secundaria,40119904,Sra. Sonia Luna,991001155\n';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Plantilla_Matricula_Whitman_2026.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CÁLCULOS DINÁMICOS PARA LA PESTAÑA DE GRADOS Y AULAS (100% DIRECTO DESDE NEON DB)
  const filteredGrades = gradesList
    .filter((g) => {
      if (selectedLevelFilter === 'TODOS') return true;
      return g.level === selectedLevelFilter;
    })
    .map((g) => g.name);

  const activeGradeName =
    filteredGrades.includes(selectedGrade)
      ? selectedGrade
      : filteredGrades[0] || '';

  // Alumnos del grado o ciclo seleccionado
  const studentsInSelectedGrade = users.filter((u) => {
    if (u.role !== 'ALUMNO') return false;
    const gOrC = (u.gradeOrClass || '').toLowerCase();
    const targetG = activeGradeName.toLowerCase();
    const targetLevel = getLevelForGrade(activeGradeName);
    return (
      gOrC.includes(targetG) ||
      (u.level === targetLevel && (gOrC.includes('sin asignar') || gOrC.includes('por asignar')))
    );
  });

  // Alumnos que están 'Sin Asignar' / 'Por Asignar'
  const unassignedStudents = studentsInSelectedGrade.filter((u) => {
    const gOrC = (u.gradeOrClass || '').toLowerCase();
    return (
      gOrC.includes('sin asignar') ||
      gOrC.includes('por asignar') ||
      gOrC === activeGradeName.toLowerCase() ||
      !gOrC.includes(' - ')
    );
  });

  // Aulas activas de este grado o ciclo
  const classesForSelectedGrade = classes.filter(
    (c) => c.grade.toLowerCase() === activeGradeName.toLowerCase() && c.active !== false
  );

  // Candidatos para el modal superpuesto de añadir alumnos a un aula
  const candidateStudentsForModal = users.filter((u) => {
    if (u.role !== 'ALUMNO') return false;

    // Filtro por alcance
    if (assignScopeFilter === 'GRADE' && assignModalClass) {
      const gOrC = (u.gradeOrClass || '').toLowerCase();
      const targetG = assignModalClass.grade.toLowerCase();
      const targetLevel = getLevelForGrade(assignModalClass.grade);
      const matchesGrade =
        gOrC.includes(targetG) ||
        (u.level === targetLevel && (gOrC.includes('sin asignar') || gOrC.includes('por asignar')));
      if (!matchesGrade) return false;
    } else if (assignScopeFilter === 'UNASSIGNED') {
      const gOrC = (u.gradeOrClass || '').toLowerCase();
      const isUnassigned =
        !gOrC ||
        gOrC.includes('sin asignar') ||
        gOrC.includes('por asignar') ||
        !gOrC.includes(' - ');
      if (!isUnassigned) return false;
    }

    // Filtro por texto de búsqueda (Nombre, Apellidos, DNI o Código)
    if (assignSearchQuery.trim()) {
      const q = assignSearchQuery.toLowerCase().trim();
      const nameMatch = (u.name || '').toLowerCase().includes(q);
      const dniMatch = (u.dni || '').includes(q);
      const codeMatch = (u.studentCode || '').toLowerCase().includes(q);
      return nameMatch || dniMatch || codeMatch;
    }

    return true;
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {hasAccess && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              Gestión
            </h1>
            <Link
              href={currentUser ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-11 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-sm font-bold transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Inicio</span>
            </Link>
          </div>

          {googleAdmin && (
            <div className="inline-flex items-center gap-2 bg-white border border-slate-200 px-3 py-2 min-h-11 rounded-xl text-xs">
              <span className="font-semibold text-slate-700 max-w-[160px] truncate">{googleAdmin.name || googleAdmin.email}</span>
              <button
                type="button"
                onClick={handleLogoutGoogle}
                title="Cerrar sesión de Google"
                className="text-burgundy-900 hover:text-burgundy-800 font-bold flex items-center gap-1 cursor-pointer pl-1"
              >
                <LogOut className="w-4 h-4" />
                <span>Salir</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* NOTIFICACIÓN FLOTANTE */}
      {notification && (
        <div
          className={`p-4 rounded-2xl border text-sm font-bold flex items-center gap-2.5 ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* BLOQUEO DE SEGURIDAD SI NO ESTÁ AUTENTICADO POR CORREO */}
      {!hasAccess ? (
        <div key="gestion-lock" className="max-w-md mx-auto bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 text-center space-y-5 mt-6">
          <div className="w-14 h-14 rounded-2xl bg-burgundy-100 text-burgundy-900 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-slate-900">
              Acceso restringido
            </h2>
            <p className="text-sm text-slate-600">
              Inicia sesión con tu correo de Google autorizado.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center pt-1 w-full space-y-3">
            {/* Contenedor oficial para el botón de Google Identity Services */}
            <div id="googleSignInBtnContainer" className="flex justify-center w-full" />

            {/* Botón directo con icono de Google si el iframe de Google tarda en cargar */}
            {!googleBtnRendered && (
              <button
                type="button"
                onClick={handleCustomGoogleLogin}
                className="w-full py-3 px-4 min-h-11 bg-white hover:bg-slate-50 text-slate-800 font-bold border border-slate-300 rounded-xl flex items-center justify-center gap-3 transition text-sm cursor-pointer"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continuar con Google</span>
              </button>
            )}

            <Link
              href={currentUser ? '/dashboard' : '/login'}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-11 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-sm font-bold transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{currentUser ? 'Volver al inicio' : 'Volver al inicio de sesión'}</span>
            </Link>
          </div>
        </div>
      ) : (
        /* ACCESO PERMITIDO - MÓDULO ADMINISTRATIVO COMPLETO */
        <div key="gestion-panel" className="space-y-4">

          {/* RESPALDO DE DATOS */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 p-4 rounded-2xl">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-burgundy-900 shrink-0" />
              <span className="text-sm font-bold text-slate-900">Respaldo de base de datos</span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {isMasterAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAccessModal(true);
                    loadAllowedEmails();
                  }}
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-2.5 min-h-11 rounded-xl text-sm transition flex items-center justify-center gap-2 shrink-0"
                >
                  <Users className="w-4 h-4" />
                  <span>Accesos</span>
                </button>
              )}
              <a
                href="/api/admin/backup?download=true"
                className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4 py-2.5 min-h-11 rounded-xl text-sm transition flex items-center justify-center gap-2 shrink-0"
                title="Descargar copia de seguridad completa de la base de datos"
              >
                <Download className="w-4 h-4" />
                <span>Descargar respaldo (.json)</span>
              </a>
            </div>
          </div>

          {/* PESTAÑAS DE NAVEGACIÓN */}
          <div className="bg-white rounded-2xl p-1.5 border border-slate-200 overflow-x-auto">
            <div className="flex md:grid md:grid-cols-4 gap-1.5 min-w-max md:min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab('individual')}
                className={`py-2.5 px-4 min-h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap transition ${
                  activeTab === 'individual'
                    ? 'bg-burgundy-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>Matrícula</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('classes')}
                className={`py-2.5 px-4 min-h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap transition ${
                  activeTab === 'classes'
                    ? 'bg-burgundy-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" />
                <span>Grados y aulas</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('staff')}
                className={`py-2.5 px-4 min-h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap transition ${
                  activeTab === 'staff'
                    ? 'bg-burgundy-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Building className="w-4 h-4 shrink-0" />
                <span>Personal</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('courses')}
                className={`py-2.5 px-4 min-h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap transition ${
                  activeTab === 'courses' || activeTab === 'bulk'
                    ? 'bg-burgundy-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>Cursos</span>
              </button>
            </div>
          </div>

          {/* TAB 1: MATRÍCULA INDIVIDUAL DE ALUMNO (AULA OPCIONAL) */}
          {activeTab === 'individual' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-5">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                  <GraduationCap className="w-5 h-5 text-burgundy-900" />
                  <span>Matricular alumno</span>
                </h2>

                <form onSubmit={handleEnrollStudent} className="space-y-5">
                  
                  {/* Sección Alumno */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-burgundy-900">
                      Datos del alumno
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          DNI *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={8}
                          placeholder="Ej: 78912304"
                          value={studentForm.dni}
                          onChange={(e) => setStudentForm({ ...studentForm, dni: e.target.value })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 font-mono text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Nombres y apellidos *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ej: Matías Salazar Vega"
                          value={studentForm.name}
                          onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Nivel *
                        </label>
                        <select
                          value={studentForm.level}
                          onChange={(e) => {
                            const lvl = e.target.value as EducationLevel;
                            const gradesOfLvl = gradesList.filter((g) => g.level === lvl);
                            const firstGrade =
                              lvl === 'ACADEMIA'
                                ? 'ASIGNAR_LUEGO'
                                : gradesOfLvl[0]?.name || '';
                            setStudentForm({
                              ...studentForm,
                              level: lvl,
                              grade: firstGrade,
                            });
                          }}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-burgundy-700"
                        >
                          <option value="PRIMARIA">Primaria</option>
                          <option value="SECUNDARIA">Secundaria</option>
                          <option value="ACADEMIA">Academia Preuniversitaria</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {studentForm.level === 'ACADEMIA' ? 'Ciclo / Aula' : 'Grado *'}
                        </label>
                        <select
                          value={studentForm.grade}
                          onChange={(e) =>
                            setStudentForm({ ...studentForm, grade: e.target.value })
                          }
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-burgundy-700"
                        >
                          {studentForm.level === 'ACADEMIA' && (
                            <option value="ASIGNAR_LUEGO">
                              Por definir
                            </option>
                          )}
                          {gradesList.filter((g) => g.level === studentForm.level).length === 0 ? (
                            studentForm.level !== 'ACADEMIA' && (
                              <option value="">
                                Sin grados en {studentForm.level}
                              </option>
                            )
                          ) : (
                            gradesList
                              .filter((g) => g.level === studentForm.level)
                              .map((g) => (
                                <option key={g.id || g.name} value={g.name}>
                                  {g.name}
                                </option>
                              ))
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Contraseña (opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Por defecto es el DNI"
                          value={studentForm.password}
                          onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 font-mono text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Celular (opcional)
                        </label>
                        <input
                          type="tel"
                          placeholder="+51 987654321"
                          value={studentForm.phone}
                          onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono focus:outline-none focus:border-burgundy-700"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Sección Familiar */}
                  <div className="space-y-3 pt-4 border-t border-slate-100">
                    <h3 className="text-sm font-bold text-burgundy-900">
                      Apoderados (opcional)
                    </h3>

                    {/* 1. Datos de la Madre */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <p className="text-sm font-bold text-slate-800">Madre</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">DNI</label>
                          <input
                            type="text"
                            maxLength={8}
                            placeholder="Ej: 41011197"
                            value={studentForm.motherDni}
                            onChange={(e) => setStudentForm({ ...studentForm, motherDni: e.target.value })}
                            className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono bg-white focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Nombres</label>
                          <input
                            type="text"
                            placeholder="Ej: Lizbeth Huaccoto"
                            value={studentForm.motherName}
                            onChange={(e) => setStudentForm({ ...studentForm, motherName: e.target.value })}
                            className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Celular</label>
                          <input
                            type="tel"
                            placeholder="+51 945572343"
                            value={studentForm.motherPhone}
                            onChange={(e) => setStudentForm({ ...studentForm, motherPhone: e.target.value })}
                            className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono bg-white focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                      </div>
                    </div>

                    {/* 2. Datos del Padre */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <p className="text-sm font-bold text-slate-800">Padre</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">DNI</label>
                          <input
                            type="text"
                            maxLength={8}
                            placeholder="Ej: 40998877"
                            value={studentForm.fatherDni}
                            onChange={(e) => setStudentForm({ ...studentForm, fatherDni: e.target.value })}
                            className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono bg-white focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Nombres</label>
                          <input
                            type="text"
                            placeholder="Ej: Pedro Salazar"
                            value={studentForm.fatherName}
                            onChange={(e) => setStudentForm({ ...studentForm, fatherName: e.target.value })}
                            className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Celular</label>
                          <input
                            type="tel"
                            placeholder="+51 987654321"
                            value={studentForm.fatherPhone}
                            onChange={(e) => setStudentForm({ ...studentForm, fatherPhone: e.target.value })}
                            className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono bg-white focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                      </div>
                    </div>

                    {/* 3. Apoderado Separado / Tutor Legal Opcional */}
                    <div className="p-3.5 rounded-2xl border border-dashed border-slate-300 space-y-3">
                      <label className="flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-slate-800 min-h-11">
                        <input
                          type="checkbox"
                          checked={studentForm.hasSeparateGuardian}
                          onChange={(e) => setStudentForm({ ...studentForm, hasSeparateGuardian: e.target.checked })}
                          className="w-5 h-5 rounded text-burgundy-900 focus:ring-burgundy-500"
                        />
                        <span>Registrar otro apoderado legal</span>
                      </label>

                      {studentForm.hasSeparateGuardian && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Parentesco</label>
                            <input
                              type="text"
                              placeholder="Ej: Tía"
                              value={studentForm.parentRelationship}
                              onChange={(e) => setStudentForm({ ...studentForm, parentRelationship: e.target.value })}
                              className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">DNI</label>
                            <input
                              type="text"
                              maxLength={8}
                              placeholder="Ej: 42001122"
                              value={studentForm.parentDni}
                              onChange={(e) => setStudentForm({ ...studentForm, parentDni: e.target.value })}
                              className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Nombre completo</label>
                            <input
                              type="text"
                              placeholder="Ej: Rosa Huaccoto"
                              value={studentForm.parentName}
                              onChange={(e) => setStudentForm({ ...studentForm, parentName: e.target.value })}
                              className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Celular</label>
                            <input
                              type="tel"
                              placeholder="+51 977889900"
                              value={studentForm.parentPhone}
                              onChange={(e) => setStudentForm({ ...studentForm, parentPhone: e.target.value })}
                              className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono bg-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold py-3 px-4 min-h-11 rounded-xl transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{loading ? 'Guardando...' : 'Matricular alumno'}</span>
                  </button>
                </form>
              </div>

              {/* Tarjeta Lateral de Confirmación */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4 h-fit">
                <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Última matrícula</span>
                </h3>

                {lastEnrolledStudent ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div>
                      <h4 className="font-bold text-base text-slate-900 truncate">
                        {lastEnrolledStudent.name}
                      </h4>
                      <p className="text-xs font-mono text-burgundy-900 mt-0.5">
                        {lastEnrolledStudent.studentCode}
                      </p>
                    </div>

                    <div className="text-xs text-slate-700 space-y-1.5 pt-2 border-t border-slate-200">
                      <p><span className="text-slate-500">DNI:</span> <strong className="font-mono">{lastEnrolledStudent.dni}</strong></p>
                      <p><span className="text-slate-500">Grado:</span> {lastEnrolledStudent.gradeOrClass}</p>
                      <p><span className="text-slate-500">Nivel:</span> {lastEnrolledStudent.level}</p>
                      {lastEnrolledStudent.motherDni && (
                        <p><span className="text-slate-500">Madre:</span> {lastEnrolledStudent.motherDni} ({lastEnrolledStudent.motherName || 'Madre'})</p>
                      )}
                      {lastEnrolledStudent.fatherDni && (
                        <p><span className="text-slate-500">Padre:</span> {lastEnrolledStudent.fatherDni} ({lastEnrolledStudent.fatherName || 'Padre'})</p>
                      )}
                      {lastEnrolledStudent.parentDni && (
                        <p><span className="text-slate-500">Apoderado:</span> {lastEnrolledStudent.parentDni} ({lastEnrolledStudent.parentName || 'Apoderado'})</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-8 text-center text-slate-500 space-y-2">
                    <GraduationCap className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm">Sin matrículas recientes.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: GRADOS, AULAS & MEZCLA AUTOMÁTICA */}
          {activeTab === 'classes' && (
            <div className="space-y-4">

              {/* Selector de Nivel y Grado */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Layers className="w-5 h-5 text-burgundy-900" />
                    <span>Grados y ciclos</span>
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    {gradesList.length > 0 && (
                      <button
                        type="button"
                        onClick={handleDeleteAllGrades}
                        disabled={loading}
                        title="Eliminar todos los grados y ciclos"
                        className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-sm px-3.5 py-2.5 min-h-11 rounded-xl border border-rose-200 transition flex items-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Vaciar todo</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsCreatingGrade(!isCreatingGrade)}
                      className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm px-4 py-2.5 min-h-11 rounded-xl transition flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isCreatingGrade ? 'Cerrar' : 'Nuevo grado'}</span>
                    </button>
                  </div>
                </div>

                {/* Filtro de Nivel */}
                <div className="overflow-x-auto -mx-1 px-1">
                  <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl min-w-max">
                    {(['TODOS', 'PRIMARIA', 'SECUNDARIA', 'ACADEMIA'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          setSelectedLevelFilter(lvl);
                          const gradesForLvl = gradesList.filter(
                            (g: { id?: string; name: string; level: string }) => lvl === 'TODOS' || g.level === lvl
                          );
                          if (gradesForLvl.length > 0) {
                            setSelectedGrade(gradesForLvl[0].name);
                          }
                        }}
                        className={`px-3.5 py-2 min-h-10 rounded-lg text-sm font-bold whitespace-nowrap transition ${
                          selectedLevelFilter === lvl
                            ? 'bg-burgundy-900 text-white'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        {lvl === 'TODOS'
                          ? 'Todos'
                          : lvl === 'PRIMARIA'
                          ? 'Primaria'
                          : lvl === 'SECUNDARIA'
                          ? 'Secundaria'
                          : 'Academia'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Formulario Inline para Crear Nuevo Grado */}
                {isCreatingGrade && (
                  <form
                    onSubmit={handleCreateGrade}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <h4 className="font-bold text-sm text-slate-900">
                      Nuevo grado o ciclo
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Nombre *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ej: 1ro de Secundaria, Ciclo UNI"
                          value={newGradeName}
                          onChange={(e) => setNewGradeName(e.target.value)}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:border-burgundy-700"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Nivel *
                        </label>
                        <select
                          value={newGradeLevel}
                          onChange={(e) => setNewGradeLevel(e.target.value as any)}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-medium bg-white focus:outline-none focus:border-burgundy-700"
                        >
                          <option value="PRIMARIA">Primaria</option>
                          <option value="SECUNDARIA">Secundaria</option>
                          <option value="ACADEMIA">Academia Preuniversitaria</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsCreatingGrade(false)}
                        className="w-full sm:w-auto px-4 py-3 rounded-xl text-sm font-bold text-slate-800 bg-slate-200 hover:bg-slate-300 transition"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm px-4 py-3 rounded-xl transition disabled:opacity-50"
                      >
                        {loading ? 'Guardando...' : 'Guardar grado'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Chips de Grados y Ciclos */}
                {filteredGrades.length === 0 ? (
                  <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl space-y-3">
                    <Layers className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-semibold text-slate-600">
                      No hay grados ni ciclos registrados.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCreatingGrade(true)}
                      className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm px-4 py-2.5 min-h-11 rounded-xl transition inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Crear grado</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {filteredGrades.map((g) => {
                      const countInGrade = users.filter((u) => {
                        if (u.role !== 'ALUMNO') return false;
                        const gOrC = (u.gradeOrClass || '').toLowerCase();
                        return (
                          gOrC.includes(g.toLowerCase()) ||
                          (u.level === getLevelForGrade(g) &&
                            (gOrC.includes('sin asignar') || gOrC.includes('por asignar')))
                        );
                      }).length;

                      const isSelected = activeGradeName === g;

                      return (
                        <div
                          key={g}
                          className={`inline-flex items-center rounded-xl border transition ${
                            isSelected
                              ? 'bg-burgundy-900 text-white border-burgundy-900 font-bold'
                              : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedGrade(g);
                              setIsCreatingClass(false);
                            }}
                            className="px-3.5 py-2.5 min-h-11 text-sm font-bold flex items-center gap-2"
                          >
                            <span>{g}</span>
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full font-mono ${
                                isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {countInGrade}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteGrade(g);
                            }}
                            title={`Eliminar "${g}"`}
                            className={`pr-3 pl-1 py-2.5 min-h-11 transition ${
                              isSelected
                                ? 'text-white/70 hover:text-rose-200'
                                : 'text-slate-400 hover:text-rose-600'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Panel del Grado o Ciclo Seleccionado */}
              {Boolean(activeGradeName && filteredGrades.includes(activeGradeName)) && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-5">
                
                {/* Cabecera del Grado + Estadísticas + Botones de Acción */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="space-y-1.5">
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                      {activeGradeName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="bg-slate-100 text-slate-800 font-semibold px-2.5 py-1 rounded-lg">
                        {studentsInSelectedGrade.length} alumnos
                      </span>
                      <span
                        className={`font-semibold px-2.5 py-1 rounded-lg ${
                          unassignedStudents.length > 0
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {unassignedStudents.length} sin aula
                      </span>
                      <span className="bg-slate-100 text-slate-800 font-semibold px-2.5 py-1 rounded-lg">
                        {classesForSelectedGrade.length} aulas
                      </span>
                    </div>
                  </div>

                  {/* Botones de Mezcla Automática, Crear Aula y Eliminar Grado */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsCreatingClass(!isCreatingClass)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm px-4 py-3 min-h-11 rounded-xl transition flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isCreatingClass ? 'Cerrar' : 'Nueva aula'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteGrade(activeGradeName)}
                      disabled={loading || studentsInSelectedGrade.length > 0}
                      className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-sm px-4 py-3 min-h-11 rounded-xl transition flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                      title={
                        studentsInSelectedGrade.length > 0
                          ? `Tiene ${studentsInSelectedGrade.length} alumno(s) matriculado(s). Reasígnalos primero.`
                          : 'Eliminar grado o ciclo'
                      }
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Eliminar</span>
                    </button>

                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={handleAutoBalance}
                        disabled={loading || classesForSelectedGrade.length === 0}
                        className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm px-4 py-3 min-h-11 rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50"
                        title="Distribuye parejo a los alumnos entre las aulas disponibles"
                      >
                        <Shuffle className="w-4 h-4" />
                        <span>Mezclar aulas</span>
                      </button>
                      <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer self-start sm:self-center">
                        <input
                          type="checkbox"
                          checked={redistributeAll}
                          onChange={(e) => setRedistributeAll(e.target.checked)}
                          className="rounded text-burgundy-900 w-4 h-4"
                        />
                        <span>Incluir ya asignados</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Formulario de Crear Nueva Aula (si está abierto) */}
                {isCreatingClass && (
                  <form
                    onSubmit={handleCreateNewClass}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <School className="w-4 h-4 text-burgundy-900" />
                      <span>Nueva aula para {activeGradeName}</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Nombre / Sección *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder={
                            getLevelForGrade(activeGradeName) === 'ACADEMIA'
                              ? 'Ej: Aula 101, Grupo UNI'
                              : 'Ej: Alfa, Sección A'
                          }
                          value={newClassForm.section}
                          onChange={(e) => setNewClassForm({ ...newClassForm, section: e.target.value })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:border-burgundy-700"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Turno *
                        </label>
                        <select
                          value={newClassForm.shift}
                          onChange={(e) => setNewClassForm({ ...newClassForm, shift: e.target.value as any })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-medium bg-white focus:outline-none focus:border-burgundy-700"
                        >
                          <option value="MAÑANA">Mañana</option>
                          <option value="TARDE">Tarde</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Capacidad
                        </label>
                        <input
                          type="number"
                          value={newClassForm.capacity}
                          onChange={(e) => setNewClassForm({ ...newClassForm, capacity: Number(e.target.value) })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:border-burgundy-700"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Aula física
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: Aula 102"
                          value={newClassForm.classroomNumber}
                          onChange={(e) => setNewClassForm({ ...newClassForm, classroomNumber: e.target.value })}
                          className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:border-burgundy-700"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsCreatingClass(false)}
                        className="w-full sm:w-auto px-4 py-3 rounded-xl text-sm font-bold text-slate-800 bg-slate-200 hover:bg-slate-300 transition"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm px-4 py-3 rounded-xl transition disabled:opacity-50"
                      >
                        {loading ? 'Guardando...' : 'Crear aula'}
                      </button>
                    </div>
                  </form>
                )}

                {/* ALUMNOS SIN ASIGNAR */}
                {unassignedStudents.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h4 className="font-bold text-sm text-amber-950">
                        Sin aula ({unassignedStudents.length})
                      </h4>
                      {classesForSelectedGrade.length > 0 && (
                        <button
                          type="button"
                          onClick={handleAutoBalance}
                          disabled={loading}
                          className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold px-4 py-2.5 min-h-11 rounded-xl transition flex items-center justify-center gap-1.5"
                        >
                          <Shuffle className="w-4 h-4" />
                          <span>Asignar todos</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
                      {unassignedStudents.map((st) => (
                        <div
                          key={st.id}
                          className="bg-white p-3 rounded-xl border border-amber-200 space-y-2"
                        >
                          <div>
                            <p className="font-bold text-sm text-slate-900 truncate">{st.name}</p>
                            <p className="text-xs text-slate-500 font-mono">DNI {st.dni}</p>
                          </div>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleMoveStudent(st.id, st.name, e.target.value);
                              }
                            }}
                            className="w-full text-base sm:text-xs font-semibold bg-amber-50 border border-amber-300 rounded-xl px-3 py-2.5 text-amber-950 focus:outline-none"
                          >
                            <option value="" disabled>Asignar a aula...</option>
                            {classesForSelectedGrade.map((cls) => {
                              const count = studentsInSelectedGrade.filter(
                                (u) => (u.gradeOrClass || '').toLowerCase().trim() === cls.name.toLowerCase().trim()
                              ).length;
                              const vac = (cls.capacity || 35) - count;
                              return (
                                <option key={cls.id || cls.code} value={cls.name}>
                                  {cls.name} ({vac > 0 ? `${vac} vacantes` : 'Completa'})
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* COLUMNAS PARA CADA AULA CREADA */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                  {classesForSelectedGrade.map((cls) => {
                    const studentsInThisClass = studentsInSelectedGrade.filter(
                      (u) => (u.gradeOrClass || '').toLowerCase().trim() === cls.name.toLowerCase().trim()
                    );
                    const occupancy = studentsInThisClass.length;
                    const maxCap = cls.capacity || 35;
                    const percent = Math.min(Math.round((occupancy / maxCap) * 100), 100);

                    return (
                      <div
                        key={cls.id || cls.code}
                        className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                      >
                        {/* Cabecera del Aula */}
                        <div className="border-b border-slate-100 pb-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-bold text-base text-slate-900 truncate">
                              {cls.name}
                            </h4>
                            {studentsInThisClass.length === 0 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteClass(cls.id, cls.name)}
                                title="Eliminar aula vacía"
                                className="p-2 text-slate-400 hover:text-rose-600 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>Turno {cls.shift}</span>
                            <span className="font-semibold text-slate-800">
                              {occupancy} / {maxCap}
                            </span>
                          </div>

                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-burgundy-900 rounded-full transition-all"
                              style={{ width: `${percent}%` }}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAssignModalClass(cls);
                                setAssignSearchQuery('');
                                setSelectedStudentIds([]);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-11 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition"
                            >
                              <UserPlus className="w-4 h-4" />
                              <span>Añadir</span>
                            </button>
                            {studentsInThisClass.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setBulkCardStudents(studentsInThisClass);
                                  setBulkCardTitle(`${selectedGrade} - ${cls.name}`);
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-11 bg-burgundy-50 hover:bg-burgundy-100 text-burgundy-900 rounded-xl text-xs font-bold transition"
                              >
                                <IdCard className="w-4 h-4" />
                                <span>Carnets ({studentsInThisClass.length})</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Botón compacto para abrir todos los alumnos del aula y hacer cambios masivos */}
                        <button
                          type="button"
                          onClick={() => {
                            setViewClassModal(cls);
                            setViewClassSearch('');
                            setBulkMoveStudentIds([]);
                            setBulkMoveTargetClass('');
                          }}
                          className="w-full min-h-11 px-4 py-3 bg-burgundy-900 hover:bg-burgundy-800 text-white rounded-xl text-sm font-bold transition flex items-center justify-between gap-2"
                        >
                          <span className="flex items-center gap-2">
                            <Users className="w-4 h-4" />
                            <span>
                              {studentsInThisClass.length === 0
                                ? 'Aula vacía (0 alumnos)'
                                : `Ver alumnos (${studentsInThisClass.length})`}
                            </span>
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}

                  {/* Tarjeta si no hay aulas */}
                  {classesForSelectedGrade.length === 0 && (
                    <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center space-y-3 bg-slate-50 md:col-span-2 xl:col-span-3">
                      <School className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="font-semibold text-slate-700 text-sm">No hay aulas para {selectedGrade}.</p>
                      <button
                        type="button"
                        onClick={() => setIsCreatingClass(true)}
                        className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm px-4 py-2.5 min-h-11 rounded-xl transition"
                      >
                        Crear primera aula
                      </button>
                    </div>
                  )}

                </div>

                {/* Sección: Cursos Asignados a este Grado Escolar */}
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-base text-slate-900 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-burgundy-900" />
                      <span>Cursos ({coursesOfGrade.length})</span>
                    </h4>

                    <button
                      type="button"
                      onClick={() => {
                        if (selectedGrade) setCourseTabGrade(selectedGrade);
                        setActiveTab('courses');
                      }}
                      className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-2 min-h-11 rounded-xl text-sm transition flex items-center gap-1.5"
                    >
                      <span>Administrar</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  {isAddingCourse && (
                    <form
                      onSubmit={handleAddCourseToGrade}
                      className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Nombre del curso (ej: Matemática)"
                        value={newGradeCourseName}
                        onChange={(e) => setNewGradeCourseName(e.target.value)}
                        className="w-full sm:flex-1 px-3.5 py-3 text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-burgundy-700"
                      />
                      <button
                        type="submit"
                        className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm px-4 py-3 min-h-11 rounded-xl shrink-0 transition"
                      >
                        Guardar
                      </button>
                    </form>
                  )}

                  {coursesOfGrade.length === 0 ? (
                    <p className="text-sm text-slate-500 py-2">
                      Sin cursos asignados.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {coursesOfGrade.map((c) => (
                        <div
                          key={c.id}
                          className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-sm font-semibold text-slate-800 flex items-center gap-2"
                        >
                          <span>{c.courseName}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteCourseFromGrade(c.id, c.courseName)}
                            title="Eliminar curso"
                            className="text-slate-400 hover:text-rose-600 transition p-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
              )}

            </div>
          )}

          {/* TAB 3: CREAR DOCENTE / DIRECTIVO */}
          {activeTab === 'staff' && (
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 max-w-3xl mx-auto space-y-5">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Users className="w-5 h-5 text-burgundy-900" />
                <span>Registrar personal</span>
              </h2>

              <form onSubmit={handleCreateStaff} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      DNI *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={8}
                      placeholder="Ej: 20000005"
                      value={staffForm.dni}
                      onChange={(e) => setStaffForm({ ...staffForm, dni: e.target.value })}
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-300 font-mono text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nombres y apellidos *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Silvia Paredes Córdova"
                      value={staffForm.name}
                      onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Jerarquía *
                    </label>
                    <select
                      value={staffForm.hierarchy}
                      onChange={(e) => {
                        const h = e.target.value as HierarchyLevel;
                        let title = 'Profesor(a)';
                        if (h === 'DIRECTOR') title = 'Director General';
                        if (h === 'COORDINADOR') title = 'Coordinador Académico';
                        if (h === 'SECRETARIO') title = 'Secretario(a)';
                        if (h === 'JEFE_NORMAS') title = 'Jefe de Normas y Disciplina';
                        setStaffForm({ ...staffForm, hierarchy: h, hierarchyTitle: title });
                      }}
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-medium bg-white focus:outline-none focus:border-burgundy-700"
                    >
                      <option value="PROFESOR">Profesor(a)</option>
                      <option value="COORDINADOR">Coordinador Académico</option>
                      <option value="SECRETARIO">Secretario(a)</option>
                      <option value="JEFE_NORMAS">Jefe de Normas y Disciplina</option>
                      <option value="DIRECTOR">Director(a) General</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Cargo *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Profesora de Física"
                      value={staffForm.hierarchyTitle}
                      onChange={(e) => setStaffForm({ ...staffForm, hierarchyTitle: e.target.value })}
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Área o especialidad
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Ciencias y Tecnología"
                      value={staffForm.gradeOrClass}
                      onChange={(e) => setStaffForm({ ...staffForm, gradeOrClass: e.target.value })}
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Celular
                    </label>
                    <input
                      type="tel"
                      placeholder="+51 987654321"
                      value={staffForm.phone}
                      onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-base sm:text-sm font-mono focus:outline-none focus:border-burgundy-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Contraseña (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Por defecto es el DNI"
                    value={staffForm.password}
                    onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-300 font-mono text-base sm:text-sm focus:outline-none focus:border-burgundy-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold py-3 px-4 min-h-11 rounded-xl transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{loading ? 'Guardando...' : 'Guardar personal'}</span>
                </button>
              </form>

              {/* LISTA DE PERSONAL DOCENTE */}
              <div className="pt-5 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">
                    Personal registrado ({users.filter((u) => u.role === 'DOCENTE' || u.role === 'ADMIN').length})
                  </h3>
                </div>

                {/* Vista tarjetas en móvil */}
                <div className="space-y-2.5 md:hidden">
                  {users
                    .filter((u) => u.role === 'DOCENTE' || u.role === 'ADMIN')
                    .map((prof) => (
                      <div
                        key={prof.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-sm text-slate-900 truncate">{prof.name}</p>
                          <span className="text-xs font-mono text-slate-500 shrink-0">{prof.dni}</span>
                        </div>
                        <p className="text-xs font-semibold text-burgundy-900">
                          {prof.hierarchyTitle || prof.hierarchy || 'Profesor(a)'}
                        </p>
                        <p className="text-xs text-slate-600">
                          {prof.gradeOrClass || 'Todas las aulas'}
                        </p>
                      </div>
                    ))}
                </div>

                {/* Vista tabla en desktop */}
                <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-700 font-bold text-xs border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-3.5">DNI</th>
                        <th className="py-3 px-3.5">Nombre</th>
                        <th className="py-3 px-3.5">Cargo</th>
                        <th className="py-3 px-3.5">Área / Aulas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users
                        .filter((u) => u.role === 'DOCENTE' || u.role === 'ADMIN')
                        .map((prof) => (
                          <tr key={prof.id} className="hover:bg-slate-50 transition">
                            <td className="py-3 px-3.5 font-mono text-xs text-slate-600">{prof.dni}</td>
                            <td className="py-3 px-3.5 font-bold text-slate-900">{prof.name}</td>
                            <td className="py-3 px-3.5">
                              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-burgundy-50 text-burgundy-900">
                                {prof.hierarchyTitle || prof.hierarchy || 'Profesor(a)'}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-xs text-slate-600">
                              {prof.gradeOrClass || 'Todas las aulas'}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CREACIÓN Y GESTIÓN DE CURSOS */}
          {(activeTab === 'courses' || activeTab === 'bulk') && (
            <div className="space-y-4">
              
              {/* Selector de Nivel y Grado */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-burgundy-900" />
                    <span>Cursos por grado</span>
                  </h2>

                  {/* Selector Nivel */}
                  <div className="overflow-x-auto -mx-1 px-1">
                    <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl min-w-max">
                      <button
                        type="button"
                        onClick={() => {
                          setCourseTabLevel('SECUNDARIA');
                          const found = gradesList.find((g) => g.level === 'SECUNDARIA');
                          setCourseTabGrade(found ? found.name : '');
                        }}
                        className={`px-3.5 py-2 min-h-10 rounded-lg text-sm font-bold whitespace-nowrap transition ${
                          courseTabLevel === 'SECUNDARIA'
                            ? 'bg-burgundy-900 text-white'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Secundaria
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCourseTabLevel('PRIMARIA');
                          const found = gradesList.find((g) => g.level === 'PRIMARIA');
                          setCourseTabGrade(found ? found.name : '');
                        }}
                        className={`px-3.5 py-2 min-h-10 rounded-lg text-sm font-bold whitespace-nowrap transition ${
                          courseTabLevel === 'PRIMARIA'
                            ? 'bg-burgundy-900 text-white'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Primaria
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCourseTabLevel('ACADEMIA');
                          const found = gradesList.find((g) => g.level === 'ACADEMIA');
                          setCourseTabGrade(found ? found.name : '');
                        }}
                        className={`px-3.5 py-2 min-h-10 rounded-lg text-sm font-bold whitespace-nowrap transition ${
                          courseTabLevel === 'ACADEMIA'
                            ? 'bg-burgundy-900 text-white'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Academia
                      </button>
                    </div>
                  </div>
                </div>

                {/* Grados / Ciclos Disponibles */}
                <div className="flex flex-wrap gap-2">
                  {gradesList.filter((g) => g.level === courseTabLevel).length === 0 ? (
                    <p className="text-sm text-slate-500 py-1">
                      No hay grados en {courseTabLevel}.
                    </p>
                  ) : (
                    gradesList
                      .filter((g) => g.level === courseTabLevel)
                      .map((gradeObj) => {
                        const gradeName = gradeObj.name;
                        const isSelected = courseTabGrade === gradeName;
                        return (
                          <button
                            key={gradeName}
                            type="button"
                            onClick={() => setCourseTabGrade(gradeName)}
                            className={`px-3.5 py-2.5 min-h-11 rounded-xl text-sm font-bold transition ${
                              isSelected
                                ? 'bg-burgundy-900 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                            }`}
                          >
                            {gradeName}
                          </button>
                        );
                      })
                  )}
                </div>
              </div>

              {!courseTabGrade ? (
                <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-2">
                  <GraduationCap className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-600 text-sm">
                    Selecciona un grado para ver sus cursos.
                  </p>
                </div>
              ) : (
                <>
                  {/* Formulario para Agregar Curso Individual */}
                  <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4 max-w-2xl">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                      <Plus className="w-4 h-4 text-burgundy-900" />
                      <span>Agregar curso a {courseTabGrade}</span>
                    </h3>

                    <form onSubmit={handleAddSingleCourse} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Prefijo / Código (opcional)
                          </label>
                          <input
                            type="text"
                            placeholder="Ej: Mate 1"
                            value={courseCodePrefix}
                            onChange={(e) => setCourseCodePrefix(e.target.value)}
                            className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-slate-300 font-mono focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Nombre del curso *
                          </label>
                          <input
                            type="text"
                            placeholder="Ej: Aritmética, Física 1"
                            value={courseSubjectName}
                            onChange={(e) => setCourseSubjectName(e.target.value)}
                            required
                            className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-burgundy-700"
                          />
                        </div>
                      </div>

                      {(courseCodePrefix || courseSubjectName) && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm">
                          <span className="text-xs text-slate-500 mr-2">Vista previa:</span>
                          <strong className="text-slate-900">
                            {courseCodePrefix && courseSubjectName
                              ? `${courseCodePrefix} (${courseSubjectName})`
                              : courseCodePrefix || courseSubjectName}
                          </strong>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Docente (opcional)
                        </label>
                        <select
                          value={courseTeacherSelected}
                          onChange={(e) => setCourseTeacherSelected(e.target.value)}
                          className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-burgundy-700"
                        >
                          <option value="">Sin docente asignado</option>
                          {users
                            .filter((u) => u.role === 'DOCENTE')
                            .map((doc) => (
                              <option key={doc.id} value={doc.name}>
                                {doc.name} ({doc.dni})
                              </option>
                            ))}
                        </select>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold text-sm py-3 px-4 min-h-11 rounded-xl transition flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Agregar curso</span>
                      </button>
                    </form>
                  </div>

                  {/* LISTADO DE CURSOS EXISTENTES */}
                  <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-base font-bold text-slate-900">
                        Cursos de {courseTabGrade} ({courseTabList.length})
                      </h3>
                    </div>

                    {courseTabLoading ? (
                      <div className="py-8 text-center text-sm text-slate-500">
                        <div className="animate-spin w-6 h-6 border-2 border-burgundy-900 border-t-transparent rounded-full mx-auto mb-2" />
                        <span>Cargando cursos...</span>
                      </div>
                    ) : courseTabList.length === 0 ? (
                      <div className="py-8 text-center text-slate-500 space-y-2">
                        <BookOpen className="w-8 h-8 mx-auto text-slate-300" />
                        <p className="text-sm font-semibold">No hay cursos registrados.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {courseTabList.map((c) => (
                          <div
                            key={c.id}
                            className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <h5 className="font-bold text-sm text-slate-900 truncate">
                                {c.courseName}
                              </h5>
                              <p className="text-xs text-slate-500 truncate">
                                {c.teacherName ? c.teacherName : 'Sin docente'}
                              </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCourse(c);
                                  setEditCourseName(c.courseName);
                                  setEditCourseTeacher(c.teacherName || '');
                                }}
                                title={`Editar ${c.courseName}`}
                                className="w-10 h-10 rounded-xl text-slate-500 hover:bg-burgundy-100 hover:text-burgundy-900 flex items-center justify-center transition"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCourseFromTab(c.id, c.courseName)}
                                title={`Eliminar ${c.courseName}`}
                                className="w-10 h-10 rounded-xl text-slate-500 hover:bg-rose-100 hover:text-rose-700 flex items-center justify-center transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL SUPERPUESTO: BUSCAR Y AÑADIR ALUMNOS A UN AULA ESPECÍFICA          */}
      {/* ========================================================================= */}
      {assignModalClass && (() => {
        const candidatesAvailableToSelect = candidateStudentsForModal.filter(
          (s) => (s.gradeOrClass || '').toLowerCase().trim() !== assignModalClass.name.toLowerCase().trim()
        );
        const allAvailableSelected =
          candidatesAvailableToSelect.length > 0 &&
          candidatesAvailableToSelect.every((s) => selectedStudentIds.includes(s.id));

        const currentOccupancy = users.filter(
          (u) => u.role === 'ALUMNO' && (u.gradeOrClass || '').toLowerCase().trim() === assignModalClass.name.toLowerCase().trim()
        ).length;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-5">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
              {/* Cabecera del Modal */}
              <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-bold text-base sm:text-lg text-slate-900 truncate">
                    Añadir a {assignModalClass.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {assignModalClass.grade} · {assignModalClass.shift} · {currentOccupancy}/{assignModalClass.capacity || 35}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAssignModalClass(null);
                    setAssignSearchQuery('');
                    setSelectedStudentIds([]);
                  }}
                  aria-label="Cerrar"
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 shrink-0 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Barra de Búsqueda y Filtros */}
              <div className="p-4 border-b border-slate-100 bg-slate-50 space-y-3 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={assignSearchQuery}
                    onChange={(e) => setAssignSearchQuery(e.target.value)}
                    placeholder="Buscar por nombre o DNI"
                    className="w-full pl-10 pr-10 py-3 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-burgundy-700"
                    autoFocus
                  />
                  {assignSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setAssignSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Filtros de Alcance */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAssignScopeFilter('GRADE')}
                      className={`px-3 py-2 min-h-10 rounded-xl text-xs font-bold transition ${
                        assignScopeFilter === 'GRADE'
                          ? 'bg-burgundy-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {assignModalClass.grade}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignScopeFilter('UNASSIGNED')}
                      className={`px-3 py-2 min-h-10 rounded-xl text-xs font-bold transition ${
                        assignScopeFilter === 'UNASSIGNED'
                          ? 'bg-burgundy-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Sin aula
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignScopeFilter('ALL')}
                      className={`px-3 py-2 min-h-10 rounded-xl text-xs font-bold transition ${
                        assignScopeFilter === 'ALL'
                          ? 'bg-burgundy-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Todos
                    </button>
                  </div>

                  {candidatesAvailableToSelect.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (allAvailableSelected) {
                          setSelectedStudentIds([]);
                        } else {
                          setSelectedStudentIds(candidatesAvailableToSelect.map((s) => s.id));
                        }
                      }}
                      className="text-xs font-bold text-burgundy-900 hover:underline py-1"
                    >
                      {allAvailableSelected
                        ? 'Deseleccionar'
                        : `Seleccionar todos (${candidatesAvailableToSelect.length})`}
                    </button>
                  )}
                </div>
              </div>

              {/* Lista de Alumnos */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {candidateStudentsForModal.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-sm bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    No se encontraron alumnos.
                  </div>
                ) : (
                  candidateStudentsForModal.map((stu) => {
                    const isInThisClass = (stu.gradeOrClass || '').toLowerCase().trim() === assignModalClass.name.toLowerCase().trim();
                    const isSelected = selectedStudentIds.includes(stu.id);

                    return (
                      <div
                        key={stu.id}
                        className={`p-3 rounded-xl border transition flex items-center justify-between gap-3 ${
                          isInThisClass
                            ? 'bg-emerald-50 border-emerald-200'
                            : isSelected
                            ? 'bg-burgundy-50 border-burgundy-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {!isInThisClass && (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedStudentIds((prev) => [...prev, stu.id]);
                                } else {
                                  setSelectedStudentIds((prev) => prev.filter((id) => id !== stu.id));
                                }
                              }}
                              className="w-5 h-5 text-burgundy-900 rounded border-slate-300 focus:ring-burgundy-500 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">
                              {stu.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              <span className="font-mono">{stu.dni}</span> · {stu.gradeOrClass || 'Sin asignar'}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isInThisClass ? (
                            <span className="inline-flex items-center gap-1 px-3 py-2 bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold">
                              <Check className="w-3.5 h-3.5" />
                              <span>En aula</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={assigningLoading}
                              onClick={() => handleAssignSingleStudentToClass(stu, assignModalClass)}
                              className="inline-flex items-center gap-1 px-3.5 py-2.5 min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Añadir</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer con asignación masiva */}
              <div className="p-4 border-t border-slate-200 bg-white flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAssignModalClass(null);
                    setAssignSearchQuery('');
                    setSelectedStudentIds([]);
                  }}
                  className="w-full sm:w-auto px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-sm font-bold transition"
                >
                  Cerrar
                </button>
                {selectedStudentIds.length > 0 && (
                  <button
                    type="button"
                    disabled={assigningLoading}
                    onClick={() => handleAssignSelectedStudentsToClass(assignModalClass)}
                    className="w-full sm:w-auto px-4 py-3 bg-burgundy-900 hover:bg-burgundy-800 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>Añadir ({selectedStudentIds.length})</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Accesos a Gestión (solo administrador principal) */}
      {showAccessModal && isMasterAdmin && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Accesos a Gestión</h3>
              <button
                type="button"
                onClick={() => setShowAccessModal(false)}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddAccessEmail} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Correo de Google *
                </label>
                <input
                  type="email"
                  required
                  placeholder="ejemplo@gmail.com"
                  value={newAccessEmail}
                  onChange={(e) => setNewAccessEmail(e.target.value)}
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Nombre o cargo (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Coordinación Académica"
                  value={newAccessName}
                  onChange={(e) => setNewAccessName(e.target.value)}
                  className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>
              <button
                type="submit"
                disabled={savingAccess}
                className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition disabled:opacity-50"
              >
                {savingAccess ? 'Guardando...' : 'Dar acceso'}
              </button>
            </form>

            <div className="border-t border-slate-100 pt-3 space-y-2">
              <p className="text-xs font-bold text-slate-500">Correos autorizados</p>

              {/* Administrador principal fijo */}
              <div className="flex items-center justify-between gap-2 bg-burgundy-50 border border-burgundy-200 rounded-xl px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-burgundy-950 truncate">{AUTHORIZED_ADMIN_EMAIL}</p>
                  <p className="text-xs text-burgundy-700">Administrador principal</p>
                </div>
                <ShieldCheck className="w-4 h-4 text-burgundy-800 shrink-0" />
              </div>

              {allowedEmails.length === 0 ? (
                <p className="text-sm text-slate-400 py-2 text-center">
                  No hay otros correos agregados.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {allowedEmails.map((item) => (
                    <div
                      key={item.email}
                      className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{item.email}</p>
                        {item.name && <p className="text-xs text-slate-500 truncate">{item.name}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveAccessEmail(item.email)}
                        aria-label={`Quitar acceso a ${item.email}`}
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

      {/* Modal Ver Alumnos del Aula + Cambio Masivo de Aula */}
      {viewClassModal && (() => {
        const clsStudents = users.filter(
          (s) => s.role === 'ALUMNO' && s.gradeOrClass === viewClassModal.name
        );
        const filteredClsStudents = clsStudents.filter((s) => {
          const q = viewClassSearch.trim().toLowerCase();
          if (!q) return true;
          return s.name.toLowerCase().includes(q) || s.dni.includes(q);
        });
        const otherClassesInGrade = classes.filter(
          (c) => c.grade === viewClassModal.grade && c.name !== viewClassModal.name
        );
        const allFilteredSelected =
          filteredClsStudents.length > 0 &&
          filteredClsStudents.every((s) => bulkMoveStudentIds.includes(s.id));

        const handleBulkMove = async () => {
          if (!bulkMoveTargetClass || bulkMoveStudentIds.length === 0) return;
          setBulkMoving(true);
          try {
            await Promise.all(
              bulkMoveStudentIds.map((id) => moveStudentClassApi(id, bulkMoveTargetClass))
            );
            notify(
              'success',
              `${bulkMoveStudentIds.length} alumno(s) movido(s) a "${bulkMoveTargetClass}".`
            );
            setBulkMoveStudentIds([]);
            setBulkMoveTargetClass('');
            await refreshData();
          } catch (err: any) {
            notify('error', err.message || 'Error al mover alumnos');
          } finally {
            setBulkMoving(false);
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-base font-black text-slate-900 truncate">
                    {viewClassModal.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {clsStudents.length} / {viewClassModal.capacity} alumnos • Turno {viewClassModal.shift}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewClassModal(null)}
                  aria-label="Cerrar"
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Buscador + Seleccionar todos */}
              <div className="px-4 sm:px-5 py-3 border-b border-slate-100 space-y-2.5 bg-slate-50/70 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar alumno por nombre o DNI..."
                    value={viewClassSearch}
                    onChange={(e) => setViewClassSearch(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 min-h-11 text-base sm:text-sm rounded-xl border border-slate-200 bg-white"
                  />
                </div>

                {filteredClsStudents.length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setBulkMoveStudentIds(
                              Array.from(new Set([...bulkMoveStudentIds, ...filteredClsStudents.map((s) => s.id)]))
                            );
                          } else {
                            const filteredSet = new Set(filteredClsStudents.map((s) => s.id));
                            setBulkMoveStudentIds((prev) => prev.filter((id) => !filteredSet.has(id)));
                          }
                        }}
                        className="w-4 h-4 rounded accent-burgundy-900"
                      />
                      <span>Seleccionar todos ({filteredClsStudents.length})</span>
                    </label>

                    {bulkMoveStudentIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBulkMoveStudentIds([])}
                        className="text-xs font-bold text-slate-500 hover:text-slate-800"
                      >
                        Limpiar ({bulkMoveStudentIds.length})
                      </button>
                    )}
                  </div>
                )}

                {/* Barra de cambio masivo cuando hay seleccionados */}
                {bulkMoveStudentIds.length > 0 && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-burgundy-50 border border-burgundy-200 rounded-xl p-2.5">
                    <select
                      value={bulkMoveTargetClass}
                      onChange={(e) => setBulkMoveTargetClass(e.target.value)}
                      className="flex-1 text-base sm:text-sm font-semibold bg-white border border-burgundy-200 rounded-xl px-3 py-2.5 min-h-11 text-slate-900"
                    >
                      <option value="">Mover {bulkMoveStudentIds.length} seleccionado(s) a...</option>
                      <option value={`${viewClassModal.grade} - Sin Asignar`}>
                        Quitar de aula (Sin asignar)
                      </option>
                      {otherClassesInGrade.map((other) => (
                        <option key={other.id || other.code} value={other.name}>
                          {other.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!bulkMoveTargetClass || bulkMoving}
                      onClick={handleBulkMove}
                      className="bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-2.5 min-h-11 rounded-xl text-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
                    >
                      <ArrowRightLeft className="w-4 h-4" />
                      <span>{bulkMoving ? 'Moviendo...' : `Mover (${bulkMoveStudentIds.length})`}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Lista desplazable de alumnos */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2">
                {filteredClsStudents.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-400">
                    {clsStudents.length === 0
                      ? 'Esta aula aún no tiene alumnos.'
                      : 'No se encontraron alumnos con esa búsqueda.'}
                  </div>
                ) : (
                  filteredClsStudents.map((stu) => {
                    const isChecked = bulkMoveStudentIds.includes(stu.id);
                    return (
                      <div
                        key={stu.id}
                        className={`p-3 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isChecked
                            ? 'bg-burgundy-50/70 border-burgundy-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <label className="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setBulkMoveStudentIds((prev) => [...prev, stu.id]);
                              } else {
                                setBulkMoveStudentIds((prev) => prev.filter((id) => id !== stu.id));
                              }
                            }}
                            className="w-5 h-5 rounded accent-burgundy-900 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">{stu.name}</p>
                            <p className="text-xs font-mono text-slate-500">DNI {stu.dni}</p>
                          </div>
                        </label>

                        <div className="flex items-center gap-2 pl-8 sm:pl-0">
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleMoveStudent(stu.id, stu.name, e.target.value);
                              }
                            }}
                            className="flex-1 sm:w-44 text-sm sm:text-xs font-semibold bg-white border border-slate-200 rounded-xl px-3 py-2 min-h-10 text-slate-700"
                          >
                            <option value="" disabled>
                              Cambiar aula...
                            </option>
                            <option value={`${viewClassModal.grade} - Sin Asignar`}>
                              Quitar de aula
                            </option>
                            {otherClassesInGrade.map((other) => (
                              <option key={other.id || other.code} value={other.name}>
                                {other.name}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setSelectedStudentForCard(stu)}
                            title="Ver carnet"
                            className="w-10 h-10 rounded-xl bg-white border border-slate-200 hover:border-burgundy-300 flex items-center justify-center text-burgundy-900 shrink-0"
                          >
                            <IdCard className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Editar Curso (Nombre y Docente Asignado) */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Editar curso</h3>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editCourseName.trim()) return;
                setSavingCourseEdit(true);
                try {
                  await updateCourseApi(editingCourse.id, {
                    courseName: editCourseName.trim(),
                    teacherName: editCourseTeacher.trim() || undefined,
                  });
                  notify('success', 'Curso actualizado.');
                  setEditingCourse(null);
                  if (courseTabGrade) await loadCoursesForCourseTab(courseTabGrade);
                  if (selectedGrade) {
                    const updated = await fetchCoursesApi(selectedGrade);
                    setCoursesOfGrade(updated || []);
                  }
                } catch (err: any) {
                  notify('error', err.message || 'Error al actualizar curso');
                } finally {
                  setSavingCourseEdit(false);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Nombre del curso *
                </label>
                <input
                  type="text"
                  required
                  value={editCourseName}
                  onChange={(e) => setEditCourseName(e.target.value)}
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Docente asignado
                </label>
                <select
                  value={editCourseTeacher}
                  onChange={(e) => setEditCourseTeacher(e.target.value)}
                  className="w-full text-base sm:text-sm font-semibold border border-slate-200 rounded-xl px-3.5 py-3 min-h-11 bg-white"
                >
                  <option value="">Sin docente asignado</option>
                  {editCourseTeacher &&
                    !users.some(
                      (u) =>
                        (u.role === 'DOCENTE' || u.role === 'ADMIN') &&
                        u.name === editCourseTeacher
                    ) && <option value={editCourseTeacher}>{editCourseTeacher}</option>}
                  {users
                    .filter((u) => u.role === 'DOCENTE' || u.role === 'ADMIN')
                    .map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCourseEdit}
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm min-h-11 transition disabled:opacity-50"
                >
                  {savingCourseEdit ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Carnet Individual */}
      {selectedStudentForCard && (
        <StudentCardModal
          student={selectedStudentForCard}
          onClose={() => setSelectedStudentForCard(null)}
        />
      )}

      {/* Modal Impresión Masiva de Carnets del Aula */}
      {bulkCardStudents && (
        <StudentBulkCardModal
          students={bulkCardStudents}
          classroomTitle={bulkCardTitle}
          onClose={() => {
            setBulkCardStudents(null);
            setBulkCardTitle('');
          }}
        />
      )}

    </div>
  );
}

