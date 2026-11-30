'use client';

import React, { useState, useEffect } from 'react';
import { User } from '../types';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  RotateCw,
  QrCode,
  ShieldCheck,
  IdCard,
} from 'lucide-react';

interface StudentCardModalProps {
  student: User;
  onClose: () => void;
}

export const StudentCardModal: React.FC<StudentCardModalProps> = ({
  student,
  onClose,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Extraer ciclo y aula
  const rawClass = student.gradeOrClass || 'Academia - Aula 1';
  const cycleName = rawClass.includes(' - ') ? rawClass.split(' - ')[0].trim() : rawClass;
  const classroomName = rawClass.includes(' - ') ? rawClass.split(' - ')[1].trim() : 'Aula General';
  const studentCode = student.studentCode || `WHT-2026-${student.dni.slice(-4)}`;

  // Generar código QR de alta resolución con el DNI del alumno
  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(student.dni, {
      width: 280,
      margin: 1,
      color: {
        dark: '#450a0a', // burgundy profundo
        light: '#ffffff',
      },
      errorCorrectionLevel: 'H',
    })
      .then((url) => {
        if (isMounted) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Error generando QR del carnet:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [student.dni]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6 print:p-0 print:bg-white print:static"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto flex flex-col print:shadow-none print:border-none print:max-w-none print:max-h-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del modal (oculta al imprimir) */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <IdCard className="w-5 h-5 text-burgundy-900 shrink-0" />
            <h3 className="text-base font-bold text-slate-900 truncate">
              Carnet estudiantil
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Vista del carnet */}
        <div className="p-4 sm:p-6 flex flex-col items-center justify-center bg-slate-50 print:bg-white print:p-0 space-y-4">
          {/* Tarjeta con efecto 3D Flip */}
          <div
            className="relative w-full max-w-[420px] aspect-[1.586/1] perspective-1000 cursor-pointer select-none"
            onClick={() => setIsFlipped(!isFlipped)}
          >
            <div
              className={`w-full h-full duration-500 preserve-3d transition-transform ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* ANVERSO */}
              <div className="absolute inset-0 w-full h-full backface-hidden rounded-2xl overflow-hidden border border-lionGold-500/40 bg-gradient-to-br from-burgundy-950 via-burgundy-900 to-burgundy-850 text-white flex flex-col justify-between p-4 sm:p-5 relative">
                {/* Top: Logo y Encabezado */}
                <div className="flex items-center justify-between border-b border-lionGold-500/30 pb-2 relative z-10">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-lionGold-500 text-burgundy-950 font-black flex items-center justify-center text-sm font-serif">
                      W
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-lionGold-300 block leading-none">
                        Academia Preuniversitaria
                      </span>
                      <h4 className="font-serif font-black text-sm sm:text-base tracking-wider text-white leading-tight">
                        WHITMAN
                      </h4>
                    </div>
                  </div>

                  <span className="inline-block px-2 py-0.5 rounded-md bg-lionGold-500 text-burgundy-950 text-[10px] font-black">
                    2026
                  </span>
                </div>

                {/* Centro: Foto + Datos del Alumno + QR */}
                <div className="flex items-center gap-3 sm:gap-4 my-auto relative z-10">
                  <div className="shrink-0">
                    <div className="w-16 h-20 sm:w-20 sm:h-24 rounded-xl border-2 border-lionGold-400 bg-burgundy-800/80 overflow-hidden flex items-center justify-center relative">
                      {student.avatar ? (
                        <img
                          src={student.avatar}
                          alt={student.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl font-black font-serif text-lionGold-300">
                          {student.name.charAt(0)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <h2 className="font-black font-serif text-xs sm:text-sm text-white uppercase leading-snug line-clamp-2">
                      {student.name}
                    </h2>

                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <div>
                        <span className="text-slate-300 text-[10px] block">DNI</span>
                        <span className="font-mono font-bold text-white text-xs">{student.dni}</span>
                      </div>
                      <div>
                        <span className="text-slate-300 text-[10px] block">Código</span>
                        <span className="font-mono font-bold text-lionGold-300 text-xs">{studentCode}</span>
                      </div>
                    </div>

                    <div className="pt-0.5 flex flex-wrap gap-1">
                      <span className="bg-white/10 text-slate-100 text-[10px] font-semibold px-1.5 py-0.5 rounded">
                        {cycleName}
                      </span>
                      <span className="bg-white/10 text-lionGold-300 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded">
                        {classroomName}
                      </span>
                    </div>
                  </div>

                  {/* QR Oficial para Garita */}
                  <div className="shrink-0 flex flex-col items-center bg-white p-1 rounded-xl border border-lionGold-400/50">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR ${student.dni}`}
                        className="w-16 h-16 sm:w-20 sm:h-20 object-contain"
                      />
                    ) : (
                      <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
                        <QrCode className="w-8 h-8 text-burgundy-900 animate-pulse" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer institucional */}
                <div className="flex items-center justify-between border-t border-lionGold-500/30 pt-1.5 text-[10px] text-slate-300 relative z-10">
                  <span>Identificación académica</span>
                  <span className="font-mono font-bold text-lionGold-400">WHITMAN</span>
                </div>
              </div>

              {/* REVERSO */}
              <div className="absolute inset-0 w-full h-full backface-hidden rotate-y-180 rounded-2xl overflow-hidden border border-slate-300 bg-white text-slate-900 flex flex-col justify-between p-4 sm:p-5 relative">
                <div className="border-b border-slate-200 pb-1.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-burgundy-900" />
                    <span className="text-xs font-bold text-burgundy-950">
                      Reglamento de acceso
                    </span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-500">
                    2026
                  </span>
                </div>

                <div className="text-[10px] sm:text-xs text-slate-600 space-y-1 leading-tight my-auto">
                  <p>
                    <strong>1.</strong> Personal e intransferible. Acredita alumno matriculado.
                  </p>
                  <p>
                    <strong>2.</strong> Porte obligatorio para escaneo QR en garita de ingreso y salida.
                  </p>
                  <p>
                    <strong>3.</strong> Obligatorio para exámenes simulacro y evaluaciones.
                  </p>
                  <p>
                    <strong>4.</strong> En caso de pérdida, solicitar duplicado en Secretaría.
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-end justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-end gap-0.5 h-6">
                      {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 3, 1, 2, 4, 3, 1, 2].map((w, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-900"
                          style={{ width: `${w * 1.5}px`, height: '100%' }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-mono font-bold text-slate-700 block">
                      *{student.dni}*
                    </span>
                  </div>

                  <div className="text-center w-36 border-t border-slate-400 pt-1">
                    <p className="text-[10px] font-bold text-slate-800 leading-none">
                      Dirección Académica
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Academia Whitman
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Botones de acción */}
          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 print:hidden">
            <button
              type="button"
              onClick={() => setIsFlipped(!isFlipped)}
              className="flex-1 sm:flex-initial bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl px-4 py-3 text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              <span>{isFlipped ? 'Ver anverso' : 'Ver reverso'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 sm:flex-initial bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>
      </div>

      {/* Estilos específicos para impresión */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print\\:block,
          .perspective-1000,
          .perspective-1000 * {
            visibility: visible;
          }
          .perspective-1000 {
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%) scale(1.1);
          }
        }
      `}</style>
    </div>
  );
};
