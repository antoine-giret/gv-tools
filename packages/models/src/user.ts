export type TUser = {
  email: string | null;
  // The sign-up or the first trace, whichever comes first: an imported trace can be older
  firstDate: Date;
  // The Geovelo account linked now or before, still set once unlinked
  geoveloId: number | null;
  geoveloLinked: boolean;
  googleLinked: boolean;
  hasTraces: boolean;
  id: number;
  profilePicture: string | null;
  username: string;
};

export const USERNAME_MAX_LENGTH = 50;
