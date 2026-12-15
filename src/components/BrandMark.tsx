import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { DEFAULT_LOGO_URL, sanitizeExternalUrl } from '../lib/businessLogic';

interface EmdLogoProps {
  logoUrl?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  onDark?: boolean;
  alt?: string;
}

/**
 * Renders the official EMD PHARMA monogram logo (or an admin-customized logo URL).
 * The default attached monogram is framed tightly to remove outer canvas whitespace.
 */
export function EmdLogoMark({
  logoUrl,
  className = '',
  size = 'md',
  onDark = false,
  alt = 'EMD PHARMA logo',
}: EmdLogoProps) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = sanitizeExternalUrl(logoUrl || '') || DEFAULT_LOGO_URL;
  const isDefaultMonogram = resolvedUrl === DEFAULT_LOGO_URL;

  const sizeClasses =
    size === 'sm'
      ? 'h-8 w-[60px]'
      : size === 'lg'
      ? 'h-12 w-[90px]'
      : 'h-10 w-[76px]';

  if (imgError) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-bold tracking-tight ${
          onDark ? 'text-white' : 'text-[#0F1F2E]'
        } ${className}`}
      >
        <span className="w-7 h-7 rounded-lg bg-[#159447] text-white inline-flex items-center justify-center text-xs font-extrabold">
          +
        </span>
        <span>EMD PHARMA</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden shrink-0 ${
        onDark ? 'bg-white rounded-lg px-2.5 py-1.5 shadow-sm' : ''
      } ${className}`}
    >
      <span className={`relative block overflow-hidden ${sizeClasses}`}>
        <img
          src={resolvedUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={
            isDefaultMonogram
              ? 'absolute max-w-none h-[302%] w-auto aspect-square left-[-56%] top-[-97%] select-none pointer-events-none'
              : 'w-full h-full object-contain select-none pointer-events-none'
          }
        />
      </span>
    </span>
  );
}

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = src ? sanitizeExternalUrl(src) : '';

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EAF7EE] text-[#159447] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-2 opacity-75" />
        <span className="text-xs font-medium text-slate-700 max-w-[180px] truncate">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
