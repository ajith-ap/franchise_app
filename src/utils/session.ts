import store from '../store';
import {askToRenew} from '../store/slices/authSlice';

// An access token lasts 20 minutes. Entering the PIN again gives a new one
// (SessionRenewal). The end is worked out from the phone's own clock, which
// may not match the server's.
export const ACCESS_TOKEN_MINUTES = 20;

// The user is asked for the PIN this many minutes before the end
export const RENEW_WARNING_MINUTES = 3;

export const signInEndsAt = () => Date.now() + ACCESS_TOKEN_MINUTES * 60000;

// Before a flow of several calls: true when the sign-in is about to end, so
// the flow isn't cut off half way. The user is asked for the PIN, and can
// then start the flow again.
export const signInEndsSoon = (minutes = RENEW_WARNING_MINUTES) => {
  const endsAt = store.getState().auth.endsAt;
  if (!endsAt || endsAt - Date.now() > minutes * 60000) {
    return false;
  }
  store.dispatch(askToRenew(endsAt <= Date.now() ? 'ended' : 'beforeStart'));
  return true;
};
