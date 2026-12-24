import Image, { type StaticImageData } from 'next/image';

// The hidden theme is lazy, so it is never downloaded
export function Screenshot({
  alt,
  className = '',
  dark,
  light,
  sizes,
}: {
  alt: string;
  className?: string;
  dark: StaticImageData;
  light: StaticImageData;
  sizes: string;
}) {
  const imageClassName = `h-auto w-full rounded-lg border border-line ${className}`;

  return (
    <>
      <Image alt={alt} className={`dark:hidden ${imageClassName}`} sizes={sizes} src={light} />
      <Image alt={alt} className={`hidden dark:block ${imageClassName}`} sizes={sizes} src={dark} />
    </>
  );
}
