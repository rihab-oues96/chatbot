import axios, { AxiosError, type AxiosInstance } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL;

if (!API_BASE_URL) {
  throw new Error('VITE_API_URL is required. Set it in your front-end .env file.');
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const toUserFriendlyMessage = (error: AxiosError): string => {
  const status = error.response?.status;
  const data = error.response?.data as
    | { error?: string; message?: string }
    | string
    | undefined;

  const serverMessage =
    typeof data === 'object' && data !== null ? data.error || data.message : undefined;

  // For these statuses the server's explanation is specific and safe to show.
  if (serverMessage && (status === 400 || status === 403 || status === 409 || status === 413 || status === 429)) {
    return serverMessage;
  }

  if (status === 400) {
    return 'Please check your input and try again.';
  }

  if (status === 401) {
    return 'Invalid email or password.';
  }

  if (status === 403) {
    return 'You are not allowed to perform this action.';
  }

  if (status === 404) {
    return 'Requested data was not found.';
  }

  if (status === 409) {
    return 'This action conflicts with existing data.';
  }

  if (status === 413) {
    return 'The uploaded file is too large.';
  }

  if (status === 415) {
    return 'Unsupported file type.';
  }

  if (status && status >= 500) {
    return 'Server error. Please try again in a moment.';
  }

  if (!error.response) {
    return 'Unable to connect. Please check your internet connection.';
  }

  if (typeof data === 'string' && data.trim()) {
    return data;
  }

  const backendMessage =
    typeof data === 'object' && data !== null ? data.error || data.message : undefined;
  if (backendMessage) {
    return backendMessage;
  }

  return 'Something went wrong. Please try again.';
};

// Add token to requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      return Promise.reject(new Error(toUserFriendlyMessage(error)));
    }

    return Promise.reject(new Error('Something went wrong. Please try again.'));
  },
);

export default apiClient;
