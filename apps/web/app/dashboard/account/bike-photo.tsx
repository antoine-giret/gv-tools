import { BicycleIcon } from '@phosphor-icons/react/ssr';
import Image from 'next/image';

// A cropped thumbnail, or an icon without a photo
export function BikePhoto({ className, src }: { className: string; src: string | null }) {
  if (!src)
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-md bg-subtle text-muted ${className}`}
      >
        <BicycleIcon aria-hidden="true" className="size-1/2" />
      </span>
    );

  // Served by the API to the signed-in user only, or a local preview: not optimized
  return (
    <Image
      unoptimized
      alt=""
      className={`shrink-0 rounded-md bg-subtle object-cover ${className}`}
      height={80}
      src={src}
      width={80}
    />
  );
}
