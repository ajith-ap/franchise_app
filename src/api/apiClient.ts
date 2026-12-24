import axios from "axios";
import store from "../store";
import { askToRenew } from "../store/slices/authSlice";
import { ENDPOINTS } from "./endpoints";

const apiClient = axios.create({
  baseURL: "http://139.59.0.133",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

const bearer = (token: string) => `Bearer ${token}`;

// Signing in needs no token. A wrong PIN answers 401, which must not be
// taken for the end of the current sign-in.
const NO_TOKEN = [ENDPOINTS.LOGINMETHOD, ENDPOINTS.LOGINWITHPIN, ENDPOINTS.SENDOTP, ENDPOINTS.VERIFYOTP];

// Send the access token with every call. SetPIN supplies its own setup token.
apiClient.interceptors.request.use(config => {
  const { accessToken } = store.getState().auth;

  if (accessToken && !config.headers.Authorization && !NO_TOKEN.includes(config.url ?? "")) {
    config.headers.Authorization = bearer(accessToken);
  }

  return config;
});

// A 401 for the current access token means the session is over: it lasts
// 20 minutes, or ends early when the user signs in on another device.
// Comparing tokens ignores late replies from an old session. The user is
// asked for the PIN and stays on the same screen (SessionRenewal).
apiClient.interceptors.response.use(
  response => response,
  error => {
    const { accessToken } = store.getState().auth;

    if (
      error.response?.status === 401 &&
      accessToken &&
      error.config?.headers?.Authorization === bearer(accessToken)
    ) {
      store.dispatch(askToRenew("ended"));
    }

    return Promise.reject(error);
  }
);

// The server's message is meant for people and is shown as it is. A few
// older endpoints send the message as plain text instead of an object.
export const getErrorMessage = (
  error: any,
  fallback = "Something went wrong. Please try again."
): string => {
  if (error?.response) {
    const data = error.response.data;
    if (typeof data === "string" && data.trim() && data.length < 300) {
      return data.trim();
    }
    return data?.message || fallback;
  }
  return "Unable to reach the server. Check your connection.";
};

// returnCode is 0 on success, otherwise the HTTP status. A 2xx code is
// accepted too, as some responses have used it.
export const isSuccess = (res?: { returnCode?: number } | null): boolean => {
  const code = res?.returnCode;
  return code === 0 || (code !== undefined && code >= 200 && code < 300);
};

export default apiClient;
