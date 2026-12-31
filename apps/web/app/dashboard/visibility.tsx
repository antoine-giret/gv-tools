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
      help={`${helps[kind]}${signedInUser?.isPublic ? '' : ' Votre profil est privé : seuls vos abonnés le verront.'} Vos abonnés peuvent dire bravo et commenter.`}
      id={`${kind}-public`}
      label="Visible sur mon profil"
      onChange={onChange}
    />
  );
}
