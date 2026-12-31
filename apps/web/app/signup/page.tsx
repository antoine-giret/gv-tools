import type { Metadata } from 'next';

import { Login } from '../login/login';
import { isGoogleEnabled } from '../utils/google';

export const metadata: Metadata = {
  title: 'Créer un compte',
  description: 'Créez un compte pour suivre vos trajets, vos statistiques et vos voyages à vélo.',
};

export default function SignUpPage() {
  return <Login signUp googleEnabled={isGoogleEnabled()} />;
}
