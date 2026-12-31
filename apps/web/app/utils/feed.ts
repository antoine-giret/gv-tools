import type { TPublicTrace } from './db';

type TFeedTrip = {
  color: string;
  publicId: string;
  stagesCount: number;
  summary: { distance: number; endDate: string | null; startDate: string | null };
  title: string;
};

export type TActivityKind = 'trace' | 'trip';

export type TPerson = { name: string; profilePicture: string | null; publicId: string };

// Without those of the people who no longer follow the author
export type TInteractions = { commentsCount: number; hasReacted: boolean; reactionsCount: number };

export const COMMENT_MAX_LENGTH = 500;

// As sent to the browser
export type TComment = {
  author: TPerson;
  canDelete: boolean;
  createdAt: string;
  id: string;
  text: string;
};

// As sent to the browser
export type TFeedEntry = {
  author: TPerson;
  // Simplified, null when unknown
  geometry: GeoJSON.LineString | GeoJSON.MultiLineString | null;
  interactions: TInteractions;
  photoIds: string[];
} & ({ kind: 'trace'; trace: Omit<TPublicTrace, 'geometry'> } | { kind: 'trip'; trip: TFeedTrip });

export type TFeedPage = { entries: TFeedEntry[]; hasMore: boolean };
