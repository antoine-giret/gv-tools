import { useSyncExternalStore } from 'react';

import { isNativeApp } from '../utils/native-app';

const subscribe = () => () => {};

// False on the server and while hydrating
export const useIsNativeApp = () =>
  useSyncExternalStore(
    subscribe,
    () => isNativeApp(),
    () => false,
  );
