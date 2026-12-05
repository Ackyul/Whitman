import React from 'react';
import { User } from '../types';
import { WillmanEmblemSvg } from './WillmanLogo';

interface BarcodeCardProps {
  user: User;
  onPrint?: () => void;
}

export const BarcodeCard: React.FC<BarcodeCardProps> = ({ user, onPrint }) => {
  // Generador visual de barras estilo Code 128 basado en los dígitos del DNI
  const generateBarcodeLines = (dni: string) => {
    const bars: { width: number; isBlack: boolean }[] = [];
    const seed = dni.split('').map(Number);

    // Patrón de inicio
    bars.push({ width: 3, isBlack: true });
    bars.push({ width: 2, isBlack: false });
    bars.push({ width: 2, isBlack: true });
    bars.push({ width: 1, isBlack: false });

    seed.forEach((digit, index) => {
      const d = isNaN(digit) ? 5 : digit;
      const w1 = ((d + index) % 3) + 1;
      const w2 = ((d * 2 + 1) % 3) + 1;
      const w3 = (d % 2) + 1;

      bars.push({ width: w1, isBlack: true });
      bars.push({ width: w2, isBlack: false });
      bars.push({ width: w3, isBlack: true });
      bars.push({ width: 2, isBlack: false });
    });

    // Patrón de parada
    bars.push({ width: 2, isBlack: true });
    bars.push({ width: 1, isBlack: false });
    bars.push({ width: 4, isBlack: true });

    return bars;
  };

  const barcodeBars = generateBarcodeLines(user.dni);

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 max-w-sm mx-auto flex flex-col justify-between space-y-4 print:border-slate-800">
      {/* Cabecera del carnet */}
      <div className="bg-burgundy-900 p-3.5 rounded-xl text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <WillmanEmblemSvg theme="dark" className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <h4 className="font-black text-sm leading-tight truncate tracking-wider">
              WILLMAN
            </h4>
            <span className="text-xs text-lionGold-300 font-medium block truncate">
              {user.level === 'ACADEMIA' ? 'Academia' : 'Secundaria'}
            </span>
          </div>
        </div>
        <span className="bg-lionGold-500 text-burgundy-950 text-xs font-black px-2 py-0.5 rounded-md font-mono shrink-0">
          2026
        </span>
      </div>

      {/* Foto y datos del estudiante */}
      <div className="flex items-center gap-3.5">
        <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
          <img
            src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
            alt={user.name}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <h3 className="text-sm font-bold text-slate-900 leading-snug truncate">
            {user.name}
          </h3>
          <p className="text-xs font-semibold text-burgundy-800 truncate">
            {user.gradeOrClass}
          </p>
          <p className="text-xs font-mono text-slate-500">
            {user.studentCode || 'WHT-2026'}
          </p>
        </div>
      </div>

      {/* Código de barras para garita */}
      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-center space-y-1.5">
        <div className="flex items-center justify-center h-14 overflow-hidden px-2 bg-white border border-slate-200 rounded-lg">
          {barcodeBars.map((bar, i) => (
            <div
              key={i}
              className={`h-full shrink-0 ${bar.isBlack ? 'bg-black' : 'bg-transparent'}`}
              style={{ width: `${bar.width * 2}px` }}
            />
          ))}
        </div>
        <p className="text-sm font-mono font-bold tracking-widest text-slate-900">
          * {user.dni} *
        </p>
      </div>

      {/* Footer */}
      {user.parentDni && (
        <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
          <span>Apoderado: {user.parentDni}</span>
          <span className="font-semibold text-slate-700">Willman</span>
        </div>
      )}

      {onPrint && (
        <button
          type="button"
          onClick={onPrint}
          className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold rounded-xl px-4 py-3 text-sm transition print:hidden cursor-pointer"
        >
          Imprimir carnet
        </button>
      )}
    </div>
  );
};

