import { createSlice, PayloadAction } from '@reduxjs/toolkit';

/* -------------------------------------------------------------------------- */
/*                       The signed-in user's session                         */
/* -------------------------------------------------------------------------- */
interface Session {
  accessToken: string | null;
  userID: number | null;
  firstName: string | null;
  lastName: string | null;
  // When the access token ends, by the phone's clock (ms)
  endsAt: number | null;
}

// Why the "enter your PIN" prompt is open, if it is:
// soon        the sign-in ends in a few minutes
// beforeStart a flow of several steps was asked for with little time left
// ended       the sign-in has ended (or the server refused the token)
export type Renewal = 'soon' | 'beforeStart' | 'ended';

interface AuthState extends Session {
  renewal: Renewal | null;
}

// Kept in memory only. Reopening the app asks for the PIN again.
const initialState: AuthState = {
  accessToken: null,
  userID: null,
  firstName: null,
  lastName: null,
  endsAt: null,
  renewal: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // A new sign-in, or one renewed with the PIN, closes the prompt
    setSession: (_state, action: PayloadAction<Session>) => ({
      ...action.payload,
      renewal: null,
    }),
    // "ended" is never replaced by a milder reason
    askToRenew: (state, action: PayloadAction<Renewal>) => {
      if (state.accessToken && state.renewal !== 'ended') {
        state.renewal = action.payload;
      }
    },
    dismissRenewal: state => {
      if (state.renewal !== 'ended') {
        state.renewal = null;
      }
    },
    clearSession: () => initialState,
    // After the user changes their name on the Profile screen
    setNames: (
      state,
      action: PayloadAction<{firstName: string | null; lastName: string | null}>,
    ) => ({...state, ...action.payload}),
  },
});

export const {setSession, clearSession, setNames, askToRenew, dismissRenewal} =
  authSlice.actions;
export default authSlice.reducer;
