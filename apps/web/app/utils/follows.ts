export type TFollowStatus = 'accepted' | 'none' | 'pending';

// As sent to the browser
export type TFollow = {
  // Whether the user can open the profile: public, or followed
  canView: boolean;
  // Whether this person follows the user, rather than being followed
  isFollower: boolean;
  name: string;
  profilePicture: string | null;
  publicId: string;
  status: Exclude<TFollowStatus, 'none'>;
};
