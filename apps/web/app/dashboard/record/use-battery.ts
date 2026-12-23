import { registerPlugin } from '@capacitor/core';
import { useEffect, useState } from 'react';

type TBatteryState = { unrestricted: boolean };

// BatteryPlugin.java in apps/mobile
const Battery = registerPlugin<{
  check: () => Promise<TBatteryState>;
  request: () => Promise<TBatteryState>;
}>('Battery');

// Whether Android may stop the app while it records in the background
export function useBattery() {
  const [restricted, setRestricted] = useState(false);

  function update(state: Promise<TBatteryState>) {
    state
      .then(({ unrestricted }) => setRestricted(!unrestricted))
      .catch((err) => console.error(err));
  }

  useEffect(() => {
    // Also back from the settings of the phone
    const check = () => {
      if (!document.hidden) update(Battery.check());
    };
    check();
    document.addEventListener('visibilitychange', check);

    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  return { restricted, allow: () => update(Battery.request()) };
}
