import { User, AttendanceRecord, GradeRecord, WhitmanStats, UserRole, AcademicClass, StudentAssignment, Course } from '../types';
import { MOCK_USERS, MOCK_ATTENDANCE, MOCK_GRADES, MOCK_STATS } from './mockData';

export function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_BACKEND_URL) {
    return process.env.NEXT_PUBLIC_BACKEND_URL;
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return '';
  }
  return 'http://localhost:4000';
}

const API_BASE = '';

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);

  // En producción (Vercel), transformar llamadas a localhost hacia rutas relativas /api/...
  let resolvedUrl = url;
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    resolvedUrl = url.replace(/^https?:\/\/localhost:\d+/, '');
  }

  // Adjuntar automáticamente encabezados de sesión e identidad institucional
  const customHeaders: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('whitman_user_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.sessionToken) {
          customHeaders['x-session-token'] = parsed.sessionToken;
        }
        if (parsed.user?.id || parsed.user?.dni) {
          customHeaders['x-user-id'] = String(parsed.user?.id || parsed.user?.dni);
        }
      }
      const savedGoogle = localStorage.getItem('whitman_google_admin_session');
      if (savedGoogle) {
        const gParsed = JSON.parse(savedGoogle);
        if (gParsed?.email) {
          customHeaders['x-google-admin-email'] = String(gParsed.email).toLowerCase().trim();
        }
      }
    } catch (e) {}
  }

  const mergedHeaders = {
    ...customHeaders,
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(resolvedUrl, {
      ...options,
      headers: mergedHeaders,
      signal: controller.signal,
    });
    clearTimeout(id);
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

export async function loginUser(
  identifier: string,
  role: UserRole = 'ALUMNO',
  password?: string
): Promise<{ success: boolean; user: User; linkedStudents?: User[]; sessionToken?: string; message: string }> {
  try {
    const res = await fetchWithTimeout(`${getApiBase()}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, role, password }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Error al iniciar sesión');
    }
    return json;
  } catch (err: any) {
    if (err.message && !err.message.includes('fetch')) {
      throw err;
    }
    // Modo simulación local si el backend no está disponible
    const cleanId = identifier.trim();

    if (role === 'PADRE') {
      const children = MOCK_USERS.filter(
        (u) =>
          u.motherDni?.trim() === cleanId ||
          u.fatherDni?.trim() === cleanId ||
          u.parentDni?.trim() === cleanId
      );
      if (children.length === 0) {
        throw new Error(`No se encontró ningún estudiante vinculado al DNI de familiar "${cleanId}". Prueba con: 40112233`);
      }
      const firstChild = children[0];
      const isMother = firstChild.motherDni?.trim() === cleanId;
      const isFather = firstChild.fatherDni?.trim() === cleanId;
      const relTitle = isMother ? 'Madre' : isFather ? 'Padre' : (firstChild.parentRelationship || 'Apoderado');
      const relName = isMother ? firstChild.motherName : isFather ? firstChild.fatherName : firstChild.parentName;

      const parentUser: User = {
        id: `family-${cleanId}`,
        dni: cleanId,
        name: relName || `${relTitle} de ${firstChild.name}`,
        email: `${cleanId}@apoderados.whitman.edu.pe`,
        role: 'PADRE',
        hierarchyTitle: relTitle as any,
        level: firstChild.level,
        gradeOrClass: `${relTitle} - ${firstChild.gradeOrClass}`,
        active: true,
        createdAt: new Date().toISOString(),
      };
      return {
        success: true,
        user: parentUser,
        linkedStudents: children,
        message: `¡Bienvenido(a) ${relTitle} ${parentUser.name}!`,
      };
    }

    if (role === 'ALUMNO') {
      const student = MOCK_USERS.find(
        (u) => (u.dni === cleanId || u.studentCode?.toLowerCase() === cleanId.toLowerCase()) && u.role === 'ALUMNO'
      );
      if (!student) {
        throw new Error(`No se encontró estudiante con DNI o Código "${cleanId}". Prueba con: 72345671`);
      }
      return {
        success: true,
        user: student,
        message: `¡Bienvenido, ${student.name}!`,
      };
    }

    const staff = MOCK_USERS.find((u) => u.dni === cleanId);
    if (!staff) {
      throw new Error(`Usuario con DNI "${cleanId}" no encontrado.`);
    }
    return {
      success: true,
      user: staff,
      message: `¡Bienvenido ${staff.name}!`,
    };
  }
}

export async function registerStudent(payload: {
  dni: string;
  name: string;
  role?: string;
  level?: string;
  gradeOrClass?: string;
  parentDni?: string;
  parentName?: string;
  parentPhone?: string;
  phone?: string;
  email?: string;
  password?: string;
}): Promise<{ success: boolean; user: User; message: string }> {
  try {
    const res = await fetchWithTimeout(`${getApiBase()}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Error al registrar estudiante');
    }
    return json;
  } catch (err: any) {
    const year = new Date().getFullYear();
    const rand = Math.floor(100 + Math.random() * 900);
    const studentCode = `WHT-${year}-${rand}`;
    const targetRole = (payload.role as any) || 'ALUMNO';
    const newUser: User = {
      id: `u-${Date.now()}`,
      dni: payload.dni,
      studentCode,
      name: payload.name,
      email: payload.email || `${payload.dni}@whitman.edu.pe`,
      role: targetRole,
      level: (payload.level as any) || 'SECUNDARIA',
      gradeOrClass: payload.gradeOrClass || 'General',
      parentDni: payload.parentDni,
      parentName: payload.parentName,
      parentPhone: payload.parentPhone,
      phone: payload.phone,
      active: true,
      createdAt: new Date().toISOString(),
    };
    return {
      success: true,
      user: newUser,
      message: `¡Registro exitoso! Código asignado: ${studentCode}`,
    };
  }
}

export async function fetchUsers(role?: string, level?: string): Promise<User[]> {
  try {
    const params = new URLSearchParams();
    if (role) params.append('role', role);
    if (level) params.append('level', level);

    const res = await fetchWithTimeout(`${API_BASE}/api/users?${params.toString()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Error al obtener usuarios');
    const json = await res.json();
    return json.data;
  } catch (err) {
    return MOCK_USERS;
  }
}

export async function fetchAttendance(date?: string, level?: string): Promise<AttendanceRecord[]> {
  try {
    const params = new URLSearchParams();
    if (date) params.append('date', date);
    if (level) params.append('level', level);

    const res = await fetchWithTimeout(`${API_BASE}/api/attendance?${params.toString()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Error al obtener asistencia');
    const json = await res.json();
    return json.data;
  } catch (err) {
    return MOCK_ATTENDANCE;
  }
}

export async function markAttendance(payload: {
  dni: string;
  method?: string;
  customStatus?: string;
  notes?: string;
  scanType?: 'INGRESO' | 'SALIDA' | 'AUTO';
}): Promise<{
  success: boolean;
  message: string;
  data?: AttendanceRecord;
  user?: User;
  alreadyMarked?: boolean;
}> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/api/attendance/mark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Error al registrar asistencia');
    return json;
  } catch (err: any) {
    const user = MOCK_USERS.find((u) => u.dni.trim() === payload.dni.trim());
    if (!user) {
      throw new Error(`Estudiante con DNI ${payload.dni} no encontrado en base de Whitman.`);
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString('es-PE', { hour12: false });
    const isLate = now.getHours() > 8 || (now.getHours() === 8 && now.getMinutes() > 5);
    const isExit = payload.scanType === 'SALIDA';

    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      userId: user.id,
      userName: user.name,
      userDni: user.dni,
      level: user.level,
      gradeOrClass: user.gradeOrClass,
      date: now.toISOString().split('T')[0],
      time: isExit ? '07:45:00' : timeStr,
      exitTime: isExit ? timeStr : undefined,
      scanType: isExit ? 'SALIDA' : 'INGRESO',
      status: (payload.customStatus as any) || (isLate && !isExit ? 'TARDANZA' : 'PRESENTE'),
      method: (payload.method as any) || 'QR',
      notes: payload.notes || (isExit ? 'Salida registrada en garita' : 'Marcado en terminal local'),
    };

    return {
      success: true,
      message: isExit
        ? `¡Salida registrada para ${user.name}! [${timeStr}]`
        : `¡Asistencia registrada para ${user.name}! [${newRecord.status}]`,
      data: newRecord,
      user,
    };
  }
}

export async function updateAttendanceStatus(
  id: string,
  status: string,
  notes?: string
): Promise<AttendanceRecord> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/attendance/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, notes }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al actualizar asistencia');
  return json.data;
}

export async function fetchGrades(userId?: string, level?: string): Promise<GradeRecord[]> {
  try {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    if (level) params.append('level', level);

    const res = await fetchWithTimeout(`${getApiBase()}/api/grades?${params.toString()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Error al obtener notas');
    const json = await res.json();
    return json.data || [];
  } catch (err) {
    console.warn('Error al cargar notas de DB:', err);
    return [];
  }
}

export async function createGrade(grade: any): Promise<GradeRecord> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/grades`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(grade),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al registrar nota');
  return json.data;
}

export async function createGradesBulk(gradesList: any[]): Promise<{ count: number; message: string; data: GradeRecord[] }> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/grades`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grades: gradesList }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al registrar notas en lote');
  return json;
}

export async function updateGradeApi(id: string, updates: { score?: number; feedback?: string; title?: string; period?: string }): Promise<GradeRecord> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/grades`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...updates }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al actualizar nota');
  return json.data;
}

export async function deleteGradeApi(id: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/grades?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al eliminar calificación');
  return json;
}

export async function fetchStats(): Promise<WhitmanStats> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/api/stats`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Error al obtener estadísticas');
    const json = await res.json();
    return json.data;
  } catch (err) {
    return MOCK_STATS;
  }
}

export async function fetchAcademicClasses(level?: string): Promise<AcademicClass[]> {
  try {
    const url = level ? `${getApiBase()}/api/academic/classes?level=${level}` : `${getApiBase()}/api/academic/classes`;
    const res = await fetchWithTimeout(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('Error al obtener clases');
    const json = await res.json();
    return json.data || [];
  } catch (err) {
    return [];
  }
}

export async function fetchStudentAssignments(studentId?: string): Promise<StudentAssignment[]> {
  try {
    const url = studentId ? `${getApiBase()}/api/academic/assignments?studentId=${studentId}` : `${getApiBase()}/api/academic/assignments`;
    const res = await fetchWithTimeout(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('Error al obtener asignaciones');
    const json = await res.json();
    return json.data;
  } catch (err) {
    return [];
  }
}

export async function assignStudentToClass(studentId: string, classCode: string, notes?: string): Promise<any> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/api/academic/assign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, classCode, notes }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Error al asignar alumno');
    return json;
  } catch (err: any) {
    return { success: true, message: `Asignación guardada localmente` };
  }
}

export async function enrollStudentApi(data: any): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/enroll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al matricular alumno');
  return json;
}

export async function bulkEnrollStudentsApi(students: any[]): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/bulk-enroll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ students }),
  }, 30000);
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error en carga masiva');
  return json;
}

export async function createStaffApi(data: any): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/staff`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al registrar personal');
  return json;
}

export async function updateStaffHierarchyApi(
  id: string,
  hierarchy: string,
  hierarchyTitle: string
): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/staff`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, hierarchy, hierarchyTitle }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al actualizar cargo');
  return json;
}

export async function updateUserPasswordApi(identifier: string, newPassword: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/auth/password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, newPassword }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al actualizar contraseña');
  return json;
}

export async function createAcademicClassApi(data: Partial<AcademicClass>): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/classes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al crear aula');
  return json;
}

export async function deleteAcademicClassApi(id: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/classes?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al eliminar aula');
  return json;
}

export async function moveStudentClassApi(studentId: string, gradeOrClass: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'move', studentId, gradeOrClass }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al mover alumno');
  return json;
}

export async function autoBalanceStudentsApi(
  grade: string,
  level?: string,
  redistributeAll: boolean = false
): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'auto_balance', grade, level, redistributeAll }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al balancear aulas');
  return json;
}

export async function fetchAcademicGradesApi(): Promise<Array<{ id: string; name: string; level: string }>> {
  try {
    const res = await fetchWithTimeout(`${getApiBase()}/api/academic/grades`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Error al obtener grados');
    const json = await res.json();
    return json.data || [];
  } catch (err) {
    return [];
  }
}

export async function createAcademicGradeApi(name: string, level: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/grades`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, level }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al crear grado');
  return json;
}

export async function deleteAcademicGradeApi(id?: string, name?: string, all?: boolean): Promise<any> {
  const params = new URLSearchParams();
  if (all) params.set('all', 'true');
  if (id) params.set('id', id);
  if (name) params.set('name', name);

  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/grades?${params.toString()}`, {
    method: 'DELETE',
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al eliminar grado');
  return json;
}

export async function fetchCoursesApi(grade?: string, level?: string): Promise<Course[]> {
  try {
    const params = new URLSearchParams();
    if (grade && grade !== 'TODOS') params.set('grade', grade);
    if (level && level !== 'TODOS') params.set('level', level);

    const res = await fetchWithTimeout(`${getApiBase()}/api/academic/courses?${params.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('Error al obtener cursos');
    const json = await res.json();
    return json.data || [];
  } catch (err) {
    return [];
  }
}

export async function createCourseApi(payload: {
  gradeName: string;
  courseName: string;
  level: string;
  teacherName?: string;
}): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/courses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al crear curso');
  return json;
}

export async function createCoursesBulkApi(payload: {
  gradeName: string;
  courses: string[];
  level: string;
  teacherName?: string;
}): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/courses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al crear cursos en lote');
  return json;
}

export async function updateCourseApi(
  id: string,
  payload: { courseName: string; teacherName?: string }
): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/courses`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...payload }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al actualizar curso');
  return json;
}

export async function deleteCourseApi(id: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/courses?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al eliminar curso');
  return json;
}

export async function fetchSessionsApi(courseName?: string, gradeName?: string): Promise<any[]> {
  try {
    const params = new URLSearchParams();
    if (courseName) params.set('courseName', courseName);
    if (gradeName) params.set('gradeName', gradeName);
    const res = await fetchWithTimeout(`${getApiBase()}/api/academic/sessions?${params.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function createSessionApi(payload: {
  courseId?: string;
  courseName: string;
  gradeName: string;
  sessionNumber: number;
  title: string;
  topic?: string;
  date?: string;
  materials?: any[];
  homework?: string;
}): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al registrar sesión');
  return json;
}

export async function deleteSessionApi(id: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/sessions?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al eliminar actividad');
  return json;
}

export async function uploadMaterialFileApi(file: File): Promise<{
  id: string;
  title: string;
  url: string;
  mimeType: string;
  size: number;
}> {
  const contentType = file.type || 'application/octet-stream';

  // 1. Intentar subida directa a Cloudflare R2 mediante URL prefirmada (hasta 50 MB)
  const presignRes = await fetchWithTimeout(
    `${getApiBase()}/api/academic/materials/presign`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: file.name,
        contentType,
        size: file.size,
      }),
    },
    15000
  );
  const presignJson = await presignRes.json();
  if (!presignRes.ok) {
    throw new Error(presignJson.message || 'Error al preparar la subida');
  }

  if (presignJson.mode === 'r2' && presignJson.data?.uploadUrl) {
    const putRes = await fetch(presignJson.data.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
      },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error('Error al subir archivo a Cloudflare R2. Verifica la política CORS del bucket.');
    }
    return {
      id: presignJson.data.id,
      title: presignJson.data.title || file.name,
      url: presignJson.data.publicUrl,
      mimeType: contentType,
      size: file.size,
    };
  }

  // 2. Respaldo automático en Neon PostgreSQL (hasta 4 MB) mientras R2 no esté configurado
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetchWithTimeout(
    `${getApiBase()}/api/academic/materials/upload`,
    {
      method: 'POST',
      body: formData,
    },
    30000
  );
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al subir archivo');
  return json.data;
}

export interface AttendanceSchedule {
  entryStart: string;
  entryEnd: string;
  entryTolerance: string;
  exitStart: string;
  exitEnd: string;
}

export async function fetchAttendanceScheduleApi(): Promise<AttendanceSchedule> {
  try {
    const res = await fetchWithTimeout(`${getApiBase()}/api/attendance/schedule`, {
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('Error al obtener horarios');
    const json = await res.json();
    return json.data || {
      entryStart: '07:00',
      entryEnd: '08:00',
      entryTolerance: '08:30',
      exitStart: '13:00',
      exitEnd: '15:00',
    };
  } catch (err) {
    return {
      entryStart: '07:00',
      entryEnd: '08:00',
      entryTolerance: '08:30',
      exitStart: '13:00',
      exitEnd: '15:00',
    };
  }
}

export async function saveAttendanceScheduleApi(schedule: AttendanceSchedule): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/attendance/schedule`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(schedule),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al guardar horarios');
  return json;
}

export interface AcademicExam {
  id: string;
  name: string;
  examType: string;
  gradeName: string;
  examDate?: string;
  createdBy?: string;
}

export async function fetchAcademicExamsApi(gradeName?: string): Promise<AcademicExam[]> {
  try {
    const params = new URLSearchParams();
    if (gradeName && gradeName !== 'TODOS') params.set('gradeName', gradeName);
    const res = await fetchWithTimeout(`${getApiBase()}/api/academic/exams?${params.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function createAcademicExamApi(payload: {
  name: string;
  examType?: string;
  gradeName?: string;
  examDate?: string;
}): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/exams`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al crear examen');
  return json;
}

export async function deleteAcademicExamApi(id: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/academic/exams?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al eliminar examen');
  return json;
}

export interface GestionAccessItem {
  email: string;
  name?: string;
  addedBy?: string;
  createdAt?: string;
}

export async function checkGestionAccessApi(email: string): Promise<{ allowed: boolean; isMaster: boolean }> {
  try {
    const clean = email.toLowerCase().trim();
    if (!clean) return { allowed: false, isMaster: false };
    const res = await fetchWithTimeout(
      `${getApiBase()}/api/admin/access?email=${encodeURIComponent(clean)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) {
      const allowed =
        clean === '949237217yoshua@gmail.com' ||
        clean === 'ticonavellido@gmail.com' ||
        clean === 'secwillman01@gmail.com';
      return { allowed, isMaster: clean === '949237217yoshua@gmail.com' };
    }
    const json = await res.json();
    return { allowed: Boolean(json.allowed), isMaster: Boolean(json.isMaster) };
  } catch {
    const clean = email.toLowerCase().trim();
    const isMaster = clean === '949237217yoshua@gmail.com';
    return {
      allowed: isMaster || clean === 'ticonavellido@gmail.com' || clean === 'secwillman01@gmail.com',
      isMaster,
    };
  }
}

export async function fetchGestionAccessListApi(): Promise<GestionAccessItem[]> {
  try {
    const res = await fetchWithTimeout(`${getApiBase()}/api/admin/access`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function addGestionAccessEmailApi(email: string, name?: string): Promise<any> {
  const res = await fetchWithTimeout(`${getApiBase()}/api/admin/access`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al agregar acceso');
  return json;
}

export async function removeGestionAccessEmailApi(email: string): Promise<any> {
  const res = await fetchWithTimeout(
    `${getApiBase()}/api/admin/access?email=${encodeURIComponent(email)}`,
    { method: 'DELETE' }
  );
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'Error al revocar acceso');
  return json;
}




