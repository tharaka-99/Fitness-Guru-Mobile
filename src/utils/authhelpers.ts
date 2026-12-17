import { jwtDecode, JwtPayload } from "jwt-decode";
import axios from "axios";
import "core-js/stable/atob";

import { IAuthTokens, InitialState } from "@features/auth/context/slice";
import { store } from "@/store";
import env from "./env";

export function getDecodedTokens({ accessToken, refreshToken }: IAuthTokens) {
  const decodedTokens: {
    tokenAvailable: boolean;
    accessToken?: any;
    refreshToken?: any;
  } = {
    tokenAvailable: true,
  };

  if (!accessToken || !refreshToken) {
    decodedTokens.tokenAvailable = false;
    return { ...decodedTokens };
  }

  try {
    decodedTokens.accessToken = jwtDecode<JwtPayload>(accessToken);
    decodedTokens.refreshToken = jwtDecode<JwtPayload>(refreshToken);
  } catch (error) {
    decodedTokens.tokenAvailable = false;
  }

  return { ...decodedTokens };
}

export function isTokenExpired(token: any) {
  if (token && typeof token.exp === "number") {
    const expiryTimestamp = token.exp * 1000; // Convert to milliseconds
    return Date.now() >= expiryTimestamp;
  }

  return true; // If the token or expiry time is not available, consider it as expired
}

export const isTokenAboutToExpire = (token: any) => {
  if (token && typeof token.exp === "number") {
    const expiryTimestamp = token.exp * 1000;
    const currentTimestamp = Date.now();
    const xMinutesFromNow = currentTimestamp + 5 * 60 * 1000; // 5 minutes buffer

    return xMinutesFromNow >= expiryTimestamp;
  }

  return false;
};

// --------- Refresh Token ---------
const NewRequest = axios.create({
  baseURL: env.baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

export interface RefreshFnRes {
  success: boolean | string;
  statusCode: number;
  message: string;
  data: {
    accessToken: string;
    refreshToken: string;
  };
}

export async function refreshAccessTokenFn(
  refreshTokenOverride?: string
): Promise<RefreshFnRes> {
  const token =
    refreshTokenOverride ||
    store.getState()["feature/auth"]?.tokens?.refreshToken;

  if (!token) {
    throw new Error("No refresh token available");
  }

  const response = await NewRequest.get<RefreshFnRes>("/auth/refresh", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return response.data;
}
