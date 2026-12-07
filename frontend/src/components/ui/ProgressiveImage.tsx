import React, { useState } from 'react';
import {
  buildCloudinarySrcSet,
  getBlurPlaceholderUrl,
  optimizeImageUrl,
} from '../../lib/utils';

interface ProgressiveImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
}

export const ProgressiveImage: React.FC<ProgressiveImageProps> = ({
  src,
  alt,
  width,
  height,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  priority = false,
  className = '',
}) => {
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const blurUrl = getBlurPlaceholderUrl(src);
  const optimizedSrc = optimizeImageUrl(src, priority ? 1280 : 640);
  const srcSet = buildCloudinarySrcSet(src);

  if (hasError || !src) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-cream-100 flex items-center justify-center p-4">
        <img
          src="/images/brand-logo-sm.png"
          alt={alt}
          width={width}
          height={height}
          className="h-16 w-auto object-contain opacity-65"
        />
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-cream-100"
      style={
        blurUrl && !loaded
          ? {
              backgroundImage: `url("${blurUrl}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
    >
      <img
        src={optimizedSrc}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        {...(priority ? { fetchPriority: 'high' as const } : {})}
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
        className={`transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-90'
        } ${className}`}
      />
    </div>
  );
};
