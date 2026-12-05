import React from 'react';
import { WillmanEmblemSvg } from './WillmanLogo';

interface MascotProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const WhitmanLionMascot: React.FC<MascotProps> = ({ className = '', size = 'md' }) => {
  const sizes = {
    sm: 'w-9 h-9',
    md: 'w-14 h-14',
    lg: 'w-20 h-20',
    xl: 'w-28 h-28',
  };

  return (
    <div className={`relative inline-flex items-center justify-center ${sizes[size]} ${className}`}>
      <WillmanEmblemSvg theme="dark" className="w-full h-full" />
    </div>
  );
};
