export type TPoint = GeoJSON.Feature<GeoJSON.Point, { title: string }>;

export type TCommuteToWork = {
  id: number;
  home: TPoint;
  homeToWorkDistance: number;
  work: TPoint;
  workToHomeDistance: number;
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
