import { fromDayKey } from '../../utils/fmd';

export const euros = new Intl.NumberFormat('fr', { style: 'currency', currency: 'EUR' });

const longDate = new Intl.DateTimeFormat('fr', { dateStyle: 'long' });

export const formatDay = (key: string) => longDate.format(fromDayKey(key));
