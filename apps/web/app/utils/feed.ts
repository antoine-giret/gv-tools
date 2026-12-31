import type { TPublicTrace } from './db';

type TFeedTrip = {
  color: string;
  publicId: string;
  stagesCount: number;
  summary: { distance: number; endDate: string | null; startDate: string | null };
  title: string;
};

// As sent to the browser
export type TFeedEntry = {
  author: { name: string; profilePicture: string | null; publicId: string };
  photoIds: string[];
} & ({ kind: 'trace'; trace: TPublicTrace } | { kind: 'trip'; trip: TFeedTrip });

export type TFeedPage = { entries: TFeedEntry[]; hasMore: boolean };
