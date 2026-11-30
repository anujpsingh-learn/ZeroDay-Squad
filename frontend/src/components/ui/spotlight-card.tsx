import React, { useEffect, useRef, ReactNode, CSSProperties } from 'react';

export interface GlowCardProps {
  children?: ReactNode;
  className?: string;
  glowColor?: 'blue' | 'purple' | 'green' | 'red' | 'orange';
  size?: 'sm' | 'md' | 'lg';
  width?: string | number;
  height?: string | number;
  customSize?: boolean;
  style?: CSSProperties;
}

const glowColorMap = {
  blue: { base: 215, spread: 35 },
  purple: { base: 265, spread: 45 },
  green: { base: 145, spread: 35 },
  red: { base: 355, spread: 25 },
  orange: { base: 28, spread: 30 },
};

const sizeMap = {
  sm: 'w-48 h-64',
  md: 'w-64 h-80',
  lg: 'w-80 h-96',
};

const GlowCard: React.FC<GlowCardProps> = ({
  children,
  className = '',
  glowColor = 'blue',
  size = 'md',
  width,
  height,
  customSize = false,
  style,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncPointer = (e: PointerEvent) => {
      const { clientX: x, clientY: y } = e;
      if (cardRef.current) {
        cardRef.current.style.setProperty('--x', x.toFixed(2));
        cardRef.current.style.setProperty('--xp', (x / Math.max(window.innerWidth, 1)).toFixed(2));
        cardRef.current.style.setProperty('--y', y.toFixed(2));
        cardRef.current.style.setProperty('--yp', (y / Math.max(window.innerHeight, 1)).toFixed(2));
      }
    };

    document.addEventListener('pointermove', syncPointer, { passive: true });
    return () => document.removeEventListener('pointermove', syncPointer);
  }, []);

  const { base, spread } = glowColorMap[glowColor];

  const inlineStyles: CSSProperties & Record<string, string | number> = {
    '--base': base,
    '--spread': spread,
    '--border': '2',
    '--size': '220',
    ...style,
  };

  if (width !== undefined) {
    inlineStyles.width = typeof width === 'number' ? `${width}px` : width;
  }
  if (height !== undefined) {
    inlineStyles.height = typeof height === 'number' ? `${height}px` : height;
  }

  return (
    <div
      ref={cardRef}
      data-glow=""
      style={inlineStyles}
      className={`${customSize ? '' : `${sizeMap[size]} aspect-[3/4]`} ${className}`}
    >
      <div data-glow-aura="" aria-hidden="true" />
      {children}
    </div>
  );
};

export { GlowCard };
export default GlowCard;
