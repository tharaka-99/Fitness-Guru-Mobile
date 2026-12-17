import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { store } from '@/store';
import { InitialState, authActions } from '@features/auth/context/slice';
import { refreshAccessTokenFn } from '@utils/authhelpers';
import env from '@utils/env';

const Request: AxiosInstance = axios.create({
  baseURL: env.baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Singleton in-flight refresh promise to prevent thundering herd / race conditions
let refreshPromise: Promise<string> | null = null;

export const requestTokenRefresh = async (): Promise<string> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const auth: InitialState = store.getState()['feature/auth'];
      const currentRefreshToken = auth?.tokens?.refreshToken;

      if (!currentRefreshToken) {
        throw new Error('No refresh token available');
      }

      const res = await refreshAccessTokenFn(currentRefreshToken);
      const data = res?.data;

      if (!data?.accessToken) {
        throw new Error('Invalid token response from server');
      }

      // Update Redux store (which persists to AsyncStorage via redux-persist)
      store.dispatch(authActions.setAuthTokens(data));

      // Keep default headers updated for any future requests
      Request.defaults.headers.common['Authorization'] = `Bearer ${data.accessToken}`;

      return data.accessToken;
    } catch (error: any) {
      // ONLY clear session if server explicitly rejects refresh token (401 or 403)
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        console.warn('[Auth] Refresh token rejected or expired (401/403). Clearing session.');
        store.dispatch(authActions.clearAuth());
      } else {
        console.warn('[Auth] Refresh failed due to non-auth error; preserving session.', error?.message);
      }
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

// Request interceptor helper to attach Bearer token
const attachAuthToken = (config: InternalAxiosRequestConfig) => {
  const auth: InitialState = store.getState()['feature/auth'];
  const token = auth?.tokens?.accessToken;
  if (token) {
    if (config.headers?.set) {
      config.headers.set('Authorization', `Bearer ${token}`);
    } else {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return config;
};

Request.interceptors.request.use(attachAuthToken);

// Response interceptor helper to handle 401 and retry with refresh mutex
const handle401Response = async (error: any, axiosInstance: AxiosInstance) => {
  const originalRequest = error?.config;
  if (!originalRequest) {
    return Promise.reject(error);
  }

  const auth: InitialState = store.getState()['feature/auth'];
  const userLoggedIn =
    !!auth?.tokens?.accessToken && !!auth?.tokens?.refreshToken;

  if (
    error?.response?.status === 401 &&
    !originalRequest._retry &&
    userLoggedIn
  ) {
    originalRequest._retry = true;

    try {
      const currentAccessToken = store.getState()['feature/auth']?.tokens?.accessToken;
      const sentHeader = (originalRequest.headers?.['Authorization'] ||
        originalRequest.headers?.Authorization) as string;
      const sentToken = typeof sentHeader === 'string' ? sentHeader.replace(/^Bearer\s+/i, '') : '';

      let newAccessToken = currentAccessToken;

      // If current token in store is identical to the one that failed, request a refresh
      if (currentAccessToken && sentToken && currentAccessToken === sentToken) {
        newAccessToken = await requestTokenRefresh();
      } else if (!currentAccessToken) {
        newAccessToken = await requestTokenRefresh();
      }

      // Explicitly update original request's headers with the new access token
      if (originalRequest.headers?.set) {
        originalRequest.headers.set('Authorization', `Bearer ${newAccessToken}`);
      } else {
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
      }

      // Retry original request with the appropriate instance
      return axiosInstance(originalRequest);
    } catch (refreshErr) {
      return Promise.reject(refreshErr);
    }
  }

  return Promise.reject(error);
};

Request.interceptors.response.use(
  (response) => response,
  (error) => handle401Response(error, Request)
);

export default Request;

// Form-data specific Axios instance sharing the exact same refresh lock
let formDataInstance: AxiosInstance | null = null;

export const getApiForFormData = (): AxiosInstance => {
  if (formDataInstance) {
    return formDataInstance;
  }

  formDataInstance = axios.create({
    baseURL: env.baseURL,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  formDataInstance.interceptors.request.use(attachAuthToken, (error) => Promise.reject(error));

  formDataInstance.interceptors.response.use(
    (response) => response,
    (error) => handle401Response(error, formDataInstance!)
  );

  return formDataInstance;
};
