import apiClient from "./api";

export const authService = {
  signup: async (email: string, username: string, password: string) => {
    const response = await apiClient.post("/auth/signup", {
      email,
      username,
      password,
    });
    return response.data.data;
  },

  login: async (email: string, password: string) => {
    const response = await apiClient.post("/auth/login", {
      email,
      password,
    });
    return response.data.data;
  },

  // Admin site only: the server refuses accounts without the admin role.
  adminLogin: async (email: string, password: string) => {
    const response = await apiClient.post("/auth/admin/login", {
      email,
      password,
    });
    return response.data.data;
  },

  getProfile: async () => {
    const response = await apiClient.get("/auth/profile");
    return response.data.data;
  },
};
