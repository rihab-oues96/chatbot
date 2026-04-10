import apiClient from './api';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  profileImage?: string;
}

let cachedProfile: UserProfile | null = null;
let profileRequest: Promise<UserProfile> | null = null;

export const profileService = {
  getProfile: async (forceRefresh = false): Promise<UserProfile> => {
    if (!forceRefresh && cachedProfile) {
      return cachedProfile;
    }

    if (!forceRefresh && profileRequest) {
      return profileRequest;
    }

    profileRequest = apiClient
      .get('/auth/profile')
      .then((response) => {
        cachedProfile = response.data.data as UserProfile;
        return cachedProfile;
      })
      .finally(() => {
        profileRequest = null;
      });

    return profileRequest;
  },

  updateProfile: async (data: { email?: string; username?: string; profileImage?: string }): Promise<UserProfile> => {
    const response = await apiClient.put('/auth/profile', data);
    cachedProfile = response.data.data as UserProfile;
    return cachedProfile;
  },
};
