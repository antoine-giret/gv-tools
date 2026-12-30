import { GlobeIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useContext } from 'react';

import { Checkbox } from '../components';
import { UserContext } from '../context';

const helps = {
  trace:
    "Les 300 premiers et derniers mètres sont masqués. Les photos sont visibles, sauf celles que vous masquez une par une : vérifiez qu'elles ne montrent pas votre domicile.",
  trip: "Avec toutes ses étapes, leurs tracés et leurs photos, même ceux des traces privées. Les 300 premiers et derniers mètres de chaque trace sont masqués, ainsi que les photos que vous masquez une par une : vérifiez qu'elles ne montrent pas votre domicile.",
};

export function VisibilityField({
  checked,
  kind,
  onChange,
}: {
  checked: boolean;
  kind: keyof typeof helps;
  onChange: (checked: boolean) => void;
}) {
  const { signedInUser } = useContext(UserContext);

  return (
    <Checkbox
      checked={checked}
      help={`${helps[kind]}${signedInUser?.isPublic ? '' : ' Votre profil est privé : rendez-le public dans « Mon compte » pour que ce soit visible.'}`}
      id={`${kind}-public`}
      label="Visible sur mon profil public"
      onChange={onChange}
    />
  );
}

// On the page of what is public. Links to what the others see, once the profile is public too
export function PublicTag({ label, path }: { label: string; path: string }) {
  const { signedInUser } = useContext(UserContext);
  const className =
    'flex w-fit items-center gap-1 rounded-sm bg-subtle px-2 py-0.5 text-xs font-medium';
  const content = (
    <>
      <GlobeIcon aria-hidden="true" className="shrink-0" size={14} />
      {label}
    </>
  );

  return signedInUser?.isPublic ? (
    <Link
      className={`${className} underline outline-offset-2 outline-accent focus-visible:outline-2 pointer-coarse:min-h-11`}
      href={`/u/${signedInUser.publicId}/${path}`}
      title="Voir la page publique"
    >
      {content}
    </Link>
  ) : (
    <span className={className}>{content} (profil privé)</span>
  );
}
