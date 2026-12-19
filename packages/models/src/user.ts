export type TUser = {
  created: Date;
  email: string | null;
  // The Geovelo account linked now or before, still set once unlinked
  geoveloId: number | null;
  geoveloLinked: boolean;
  googleLinked: boolean;
  id: number;
  profilePicture: string | null;
  username: string;
};

export const USERNAME_MAX_LENGTH = 50;
