import adcrexLogoLight from '../../assets/adcrex-logo.svg';
import adcrexLogoDark from '../../assets/adcrex-logo-dark.svg';
import { useAdCrexStore } from '../../hooks/useAdCrexStore';

interface AdCrexLogoProps {
  className?: string;
  alt?: string;
}

export function AdCrexLogo({
  className = 'h-7 w-auto object-contain',
  alt = 'AdCrex',
}: AdCrexLogoProps) {
  const { resolvedTheme } = useAdCrexStore();
  return (
    <img
      src={resolvedTheme === 'dark' ? adcrexLogoDark : adcrexLogoLight}
      alt={alt}
      className={className}
    />
  );
}
