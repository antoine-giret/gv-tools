export type TUser = {
  city: string | null;
  // Whether to be emailed about the requests to follow and the comments
  communityEmails: boolean;
  email: string | null;
  // The sign-up or the first trace, whichever comes first: an imported trace can be older
  firstDate: Date;
  // The Geovelo account linked now or before, still set once unlinked
  geoveloId: number | null;
  geoveloLinked: boolean;
  googleLinked: boolean;
  hasTraces: boolean;
  id: number;
  // Whether the page of the profile can be seen by anyone, not only by the followers, at /u/<publicId>
  isPublic: boolean;
  profilePicture: string | null;
  publicId: string;
  username: string;
};

export const USERNAME_MAX_LENGTH = 50;
export const CITY_MAX_LENGTH = 100;
