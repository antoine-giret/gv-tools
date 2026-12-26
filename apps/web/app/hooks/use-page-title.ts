import { useEffect } from 'react';

import { getPageTitle } from '../utils/site';

// For a name only known in the browser: until then, the title comes from the metadata
export function usePageTitle(name: string | null | undefined) {
  useEffect(() => {
    if (name) document.title = getPageTitle(name);
  }, [name]);
}
