import { UserIcon } from '@phosphor-icons/react/ssr';
import Image from 'next/image';

export function Avatar({ src }: { src: string | null }) {
  if (!src)
    return (
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent xl:size-20">
        <UserIcon aria-hidden="true" className="size-6 xl:size-10" />
      </div>
    );

  // Already resized, and the API may only serve it to the signed-in user: not optimized
  return (
    <Image
      unoptimized
      alt=""
      className="size-12 shrink-0 rounded-full object-cover xl:size-20"
      height={80}
      src={src}
      width={80}
    />
  );
}
