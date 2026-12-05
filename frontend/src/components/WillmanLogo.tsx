import React from 'react';

interface WillmanLogoProps {
  variant?: 'emblem' | 'horizontal' | 'stacked';
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Escudo vectorial oficial de WILLMAN (100% SVG).
 * Inspirado en el emblema triangular con arco superior, W angular y punta inferior en diamante.
 */
export const WillmanEmblemSvg: React.FC<{
  className?: string;
  theme?: 'light' | 'dark';
}> = ({ className = 'w-10 h-10', theme = 'dark' }) => {
  // En fondo oscuro (azul noche): escudo amarillo brillante con detalles azul noche.
  // En fondo claro (blanco): escudo azul profundo con W y acento amarillo brillante.
  const strokeColor = theme === 'dark' ? '#FFD400' : '#041A5E';
  const fillBg = theme === 'dark' ? '#041A5E' : '#041A5E';
  const accentYellow = '#FFD400';

  return (
    <svg
      viewBox="0 0 120 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Fondo interior del escudo */}
      <path
        d="M10 21H31C41 12 50 8 60 8C70 8 79 12 89 21H110L87 62C80 74 71 85 60 104C49 85 40 74 33 62L10 21Z"
        fill={fillBg}
      />

      {/* Marco exterior del escudo con arco superior y puntas laterales */}
      <path
        d="M7 20H29.5C39.5 11.2 49.2 7 60 7C70.8 7 80.5 11.2 90.5 20H113L88.5 63.5C82 75 73 84.5 60 105.5C47 84.5 38 75 31.5 63.5L7 20Z"
        stroke={theme === 'dark' ? accentYellow : strokeColor}
        strokeWidth="5.2"
        strokeLinejoin="miter"
        strokeMiterlimit="6"
      />

      {/* Arco superior interno que refuerza la corona del escudo */}
      <path
        d="M34 22.5C42 15.5 50.5 12.5 60 12.5C69.5 12.5 78 15.5 86 22.5"
        stroke={accentYellow}
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Letra W angular principal */}
      <path
        d="M23 30H37.5L46.5 53.5L60 32.5L73.5 53.5L82.5 30H97L76.5 75.5L60 51.5L43.5 75.5L23 30Z"
        fill={accentYellow}
      />

      {/* Cortes dinámicos laterales en los flancos de la W */}
      <path d="M29 45L36 48.5L32.5 52.5L29 45Z" fill={fillBg} />
      <path d="M91 45L84 48.5L87.5 52.5L91 45Z" fill={fillBg} />

      {/* Punta inferior en forma de diamante */}
      <path d="M60 66L66.5 79.5L60 95.5L53.5 79.5L60 66Z" fill={accentYellow} />
    </svg>
  );
};

export const WillmanLogo: React.FC<WillmanLogoProps> = ({
  variant = 'horizontal',
  theme = 'light',
  size = 'md',
  className = '',
}) => {
  const emblemSizes = {
    sm: 'w-8 h-8',
    md: 'w-11 h-11',
    lg: 'w-16 h-16 sm:w-20 sm:h-20',
  };

  const titleSizes = {
    sm: 'text-lg sm:text-xl',
    md: 'text-2xl sm:text-3xl',
    lg: 'text-4xl sm:text-5xl',
  };

  const subSizes = {
    sm: 'text-[9px] tracking-[0.22em]',
    md: 'text-[10px] sm:text-xs tracking-[0.26em]',
    lg: 'text-xs sm:text-sm tracking-[0.32em]',
  };

  const wordColor = theme === 'dark' ? 'text-white' : 'text-burgundy-950';
  const subColor = theme === 'dark' ? 'text-burgundy-200' : 'text-slate-600';

  if (variant === 'emblem') {
    return <WillmanEmblemSvg className={`${emblemSizes[size]} ${className}`} theme={theme} />;
  }

  const wordmark = (
    <div className={variant === 'stacked' ? 'text-center' : 'text-left'}>
      <div
        className={`font-black leading-none tracking-wider uppercase flex items-baseline ${
          variant === 'stacked' ? 'justify-center' : ''
        } ${titleSizes[size]} ${wordColor}`}
      >
        <span className="relative inline-block">
          W
          <span
            aria-hidden="true"
            className="absolute top-[10%] right-[14%] w-[26%] h-[28%] bg-lionGold-500 -skew-x-12 rounded-[1px]"
          />
        </span>
        <span>ILLMAN</span>
      </div>
      {size !== 'sm' && (
        <p className={`font-bold uppercase mt-1 leading-none ${subSizes[size]} ${subColor}`}>
          Academia y Colegio
        </p>
      )}
    </div>
  );

  if (variant === 'stacked') {
    return (
      <div className={`inline-flex flex-col items-center gap-3 ${className}`}>
        <WillmanEmblemSvg className={emblemSizes[size]} theme={theme} />
        {wordmark}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 sm:gap-3 ${className}`}>
      <WillmanEmblemSvg className={`${emblemSizes[size]} shrink-0`} theme={theme} />
      {wordmark}
    </div>
  );
};
