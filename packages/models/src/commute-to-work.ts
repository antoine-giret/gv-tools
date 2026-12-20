export type TPoint = GeoJSON.Feature<GeoJSON.Point, { id: number; title: string | null }>;

export type TCommuteToWork = {
  id: number;
  home: TPoint;
  homeToWorkDistance: number | null;
  work: TPoint;
  workToHomeDistance: number | null;
  // First and last day (YYYY-MM-DD), null when unbounded. An ended commute is archived
  startDate: string | null;
  endDate: string | null;
};

export type TCommuteToWorkOccurence = {
  commuteToWorkId: number;
  direction: 'homeToWork' | 'workToHome';
  date: Date;
  id: number;
  order: number;
  status: 'validated' | 'potential' | 'refused';
  // Null when added manually
  userTraceId: number | null;
};

export type TCommuteToWorkOccurencesMap = {
  [day: string]: { homeToWork: TCommuteToWorkOccurence[]; workToHome: TCommuteToWorkOccurence[] };
};
