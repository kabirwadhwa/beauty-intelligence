import { getImageProps, type ImageProps } from 'next/image';

/** An optimised image as a plain <img>, with no client script. Same props as next/image. */
export function Pic({ priority, ...p }: ImageProps) {
  const { props } = getImageProps({ ...p, loading: priority ? 'eager' : 'lazy', fetchPriority: priority ? 'high' : undefined });
  return <img {...props} alt={p.alt} />;
}
