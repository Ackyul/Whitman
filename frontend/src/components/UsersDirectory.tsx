'use client';

import React, { useState } from 'react';
import { User, UserRole, EducationLevel } from '../types';
import { useWhitman } from '../context/WhitmanContext';
import {
  Users,
  Search,
  UserPlus,
  Phone,
  Mail,
  GraduationCap,
  ShieldAlert,
  Building,
  School,
  QrCode,
  CheckCircle,
  Edit3,
  X,
  Check,
} from 'lucide-react';
import { markAttendance } from '../lib/api';

interface UsersDirectoryProps {
  users: User[];
  currentRole: UserRole;
  onRefresh: () => void;
}

export const UsersDirectory: React.FC<UsersDirectoryProps> = ({
  users,
  currentRole,
  onRefresh,
}) => {
  const { updateStudentDesignation } = useWhitman();
  const [filterRole, setFilterRole] = useState<'TODOS' | UserRole>('TODOS');
  const [filterLevel, setFilterLevel] = useState<'TODOS' | EducationLevel>('TODOS');
  const [searchQuery, setSearchQuery] = useState('');
  const [markedFeedback, setMarkedFeedback] = useState<string | null>(null);

  // Modal para designar clase y grado
  const [editingStudent, setEditingStudent] = useState<User | null>(null);
  const [targetLevel, setTargetLevel] = useState<EducationLevel>('SECUNDARIA');
  const [targetClass, setTargetClass] = useState<string>('');

  const handleOpenEdit = (user: User) => {
    setEditingStudent(user);
    setTargetLevel(user.level || 'SECUNDARIA');
    setTargetClass(user.gradeOrClass || '');
  };

  const handleSaveDesignation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || !targetClass.trim()) return;

    updateStudentDesignation(editingStudent.id, targetLevel, targetClass.trim());
    setMarkedFeedback(`¡Grado y clase actualizados para ${editingStudent.name}: ${targetClass.trim()}!`);
    setEditingStudent(null);
    setTimeout(() => setMarkedFeedback(null), 4000);
    onRefresh();
  };

  const handleQuickMark = async (dni: string, name: string) => {
    try {
      await markAttendance({ dni, method: 'QR' });
      setMarkedFeedback(`¡Asistencia marcada para ${name}!`);
      setTimeout(() => setMarkedFeedback(null), 4000);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error al marcar asistencia');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (filterRole !== 'TODOS' && u.role !== filterRole) return false;
    if (filterLevel !== 'TODOS' && u.level !== filterLevel) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchName = u.name.toLowerCase().includes(q);
      const matchDni = u.dni.includes(q);
      const matchEmail = u.email.toLowerCase().includes(q);
      const matchClass = u.gradeOrClass.toLowerCase().includes(q);
      if (!matchName && !matchDni && !matchEmail && !matchClass) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {markedFeedback && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 p-4 rounded-2xl flex items-center gap-2 text-sm font-bold">
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{markedFeedback}</span>
        </div>
      )}

      {/* Barra de Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-burgundy-900" />
            <span>Miembros ({filteredUsers.length})</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              placeholder="Buscar por DNI o nombre"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3.5 py-3 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-burgundy-700"
            />
          </div>

          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value as any)}
            className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 font-medium bg-white text-slate-800 focus:outline-none focus:border-burgundy-700"
          >
            <option value="TODOS">Todos los roles</option>
            <option value="ALUMNO">Alumnos</option>
            <option value="DOCENTE">Docentes</option>
            <option value="ADMIN">Directivos</option>
          </select>

          <select
            value={filterLevel}
            onChange={(e) => setFilterLevel(e.target.value as any)}
            className="w-full text-base sm:text-sm border border-slate-200 rounded-xl px-3.5 py-3 font-medium bg-white text-slate-800 focus:outline-none focus:border-burgundy-700"
          >
            <option value="TODOS">Todos los niveles</option>
            <option value="PRIMARIA">Primaria</option>
            <option value="SECUNDARIA">Secundaria</option>
            <option value="ACADEMIA">Academia</option>
          </select>
        </div>
      </div>

      {/* Lista de Usuarios */}
      {filteredUsers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
          <Users className="w-8 h-8 mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold">No se encontraron usuarios.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUsers.map((user) => (
            <div
              key={user.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-burgundy-100 border border-slate-200 shrink-0">
                    <img
                      src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                      alt={user.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-slate-900 text-sm truncate">
                      {user.name}
                    </h4>
                    <p className="text-xs text-burgundy-800 font-semibold truncate">
                      {user.gradeOrClass}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {user.role === 'ALUMNO' ? 'Alumno' : user.role === 'DOCENTE' ? 'Docente' : 'Directivo'}
                      {user.level ? ` · ${user.level === 'ACADEMIA' ? 'Academia' : user.level === 'PRIMARIA' ? 'Primaria' : 'Secundaria'}` : ''}
                      {' · '}DNI {user.dni}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </div>
                  {user.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{user.phone}</span>
                    </div>
                  )}
                </div>
              </div>

              {user.role === 'ALUMNO' && (
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(user)}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold px-3.5 py-2.5 min-h-11 rounded-xl transition flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Cambiar aula</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickMark(user.dni, user.name)}
                    className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white text-sm font-bold px-3.5 py-2.5 min-h-11 rounded-xl transition flex items-center justify-center gap-1.5"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Asistencia</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal para designar grado y clase */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-base text-slate-900">Cambiar aula</h3>
                <p className="text-xs text-slate-500 truncate">{editingStudent.name} · DNI {editingStudent.dni}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                aria-label="Cerrar"
                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDesignation} className="p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nivel educativo
                </label>
                <select
                  value={targetLevel}
                  onChange={(e) => {
                    const lvl = e.target.value as EducationLevel;
                    setTargetLevel(lvl);
                    if (lvl === 'PRIMARIA') setTargetClass('6to Primaria - Leones');
                    if (lvl === 'SECUNDARIA') setTargetClass('5to Secundaria - Alfa');
                    if (lvl === 'ACADEMIA') setTargetClass('Ciclo Semianual UNI');
                  }}
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-slate-900 text-base sm:text-sm font-medium focus:outline-none focus:border-burgundy-700 bg-white"
                >
                  <option value="PRIMARIA">Primaria</option>
                  <option value="SECUNDARIA">Secundaria</option>
                  <option value="ACADEMIA">Academia Preuniversitaria</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Grado / Aula / Ciclo
                </label>
                <input
                  type="text"
                  required
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
                  placeholder="Ej: 5to Secundaria - Alfa"
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-slate-900 text-base sm:text-sm font-medium focus:outline-none focus:border-burgundy-700"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  Sugerencias
                </p>
                <div className="flex flex-wrap gap-2">
                  {targetLevel === 'PRIMARIA' &&
                    ['3ro Primaria - Beta', '5to Primaria - Alfa', '6to Primaria - Leones'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTargetClass(c)}
                        className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 rounded-xl font-medium transition"
                      >
                        {c}
                      </button>
                    ))}
                  {targetLevel === 'SECUNDARIA' &&
                    ['1ro Secundaria - Alfa', '3ro Secundaria - Beta', '5to Secundaria - Alfa'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTargetClass(c)}
                        className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 rounded-xl font-medium transition"
                      >
                        {c}
                      </button>
                    ))}
                  {targetLevel === 'ACADEMIA' &&
                    ['Ciclo Semianual UNI', 'Ciclo San Marcos - Medicina', 'Ciclo Repaso Intensivo', 'Ciclo Anual'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTargetClass(c)}
                        className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 rounded-xl font-medium transition"
                      >
                        {c}
                      </button>
                    ))}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Guardar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

