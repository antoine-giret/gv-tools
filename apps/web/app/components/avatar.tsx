import { UserIcon } from '@phosphor-icons/react/ssr';
import Image from 'next/image';

const sizes = {
  sm: { box: 'size-10', icon: 'size-5' },
  md: { box: 'size-12 xl:size-20', icon: 'size-6 xl:size-10' },
};

export function Avatar({
  size = 'md',
  src,
}: {
  // sm: for each item of a list
  size?: keyof typeof sizes;
  src: string | null;
}) {
  const { box, icon } = sizes[size];

  if (!src)
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full bg-accent text-on-accent ${box}`}
      >
        <UserIcon aria-hidden="true" className={icon} />
      </div>
    );

  // Already resized, and the API may only serve it to the signed-in user: not optimized
  return (
    <Image
      unoptimized
      alt=""
      className={`shrink-0 rounded-full object-cover ${box}`}
      height={80}
      src={src}
      width={80}
    />
  );
}
