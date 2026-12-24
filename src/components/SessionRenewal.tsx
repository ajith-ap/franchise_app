import {
  AppState,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, {useEffect, useRef, useState} from 'react';
import Toast from 'react-native-toast-message';
import {useDispatch, useSelector} from 'react-redux';
import {Colors} from '../assets/colors';
import {WarningIcon} from '../assets/images';
import AppButton from './AppButton';
import OtpInput from './OtpInput';
import {RootState} from '../store';
import {
  askToRenew,
  clearSession,
  dismissRenewal,
  setSession,
} from '../store/slices/authSlice';
import {LoginWithPIN} from '../api/userService';
import {getErrorMessage} from '../api/apiClient';
import {getDeviceId, getSavedMobileNumber} from '../utils/storage';
import {RENEW_WARNING_MINUTES, signInEndsAt} from '../utils/session';
import {resetToLogin} from '../navigations/navigationRef';

const EMPTY_PIN = ['', '', '', ''];
const WARNING_MS = RENEW_WARNING_MINUTES * 60000;

// "4:05" from milliseconds
const minutesLeft = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

// Asks for the PIN before the 20-minute sign-in ends, or once it has ended,
// and renews it in place: the user stays on the screen they were using.
const SessionRenewal = () => {
  const dispatch = useDispatch();
  const {accessToken, endsAt, renewal, firstName, lastName} = useSelector(
    (state: RootState) => state.auth,
  );

  const [code, setCode] = useState(EMPTY_PIN);
  const [warning, setWarning] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  // "Not now" holds until the end of the sign-in it was given for
  const warnedFor = useRef<string | null>(null);

  const visible = !!accessToken && renewal !== null;

  // Warn a few minutes before the end, and ask again at the end. Timers stop
  // while the app is in the background, so check again on return.
  useEffect(() => {
    if (!accessToken || !endsAt) {
      return;
    }
    const check = () => {
      const left = endsAt - Date.now();
      if (left <= 0) {
        dispatch(askToRenew('ended'));
      } else if (left <= WARNING_MS && warnedFor.current !== accessToken) {
        warnedFor.current = accessToken;
        dispatch(askToRenew('soon'));
      }
    };
    check();
    const timers = [
      setTimeout(check, Math.max(0, endsAt - WARNING_MS - Date.now()) + 100),
      setTimeout(check, Math.max(0, endsAt - Date.now()) + 100),
    ];
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') {
        check();
      }
    });
    return () => {
      timers.forEach(clearTimeout);
      listener.remove();
    };
  }, [accessToken, endsAt, dispatch]);

  // A fresh PIN each time the prompt opens, and a clock while it is open
  useEffect(() => {
    if (!visible) {
      return;
    }
    setCode(EMPTY_PIN);
    setWarning('');
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [visible, renewal]);

  if (!visible) {
    return null;
  }

  const ended = renewal === 'ended';
  const left = minutesLeft((endsAt ?? 0) - now);

  const signInAgain = (message: string) => {
    dispatch(clearSession());
    resetToLogin();
    Toast.show({type: 'error', text1: 'Please sign in again', text2: message});
  };

  const renew = async () => {
    if (busy) {
      return;
    }
    const pin = code.join('');
    if (!/^\d{4}$/.test(pin)) {
      setWarning('Please enter all 4 digits');
      return;
    }

    setBusy(true);
    setWarning('');
    try {
      const mobileNumber = await getSavedMobileNumber();
      if (!mobileNumber) {
        signInAgain('Sign in with your mobile number.');
        return;
      }
      const res = await LoginWithPIN(mobileNumber, pin, await getDeviceId());
      if (!res.accessToken) {
        setWarning(res.message || 'Unable to sign in');
        return;
      }
      dispatch(
        setSession({
          accessToken: res.accessToken,
          userID: res.userID,
          firstName: res.firstName ?? firstName,
          lastName: res.lastName ?? lastName,
          endsAt: signInEndsAt(),
        }),
      );
      Toast.show({
        type: 'success',
        text1: 'You are still signed in',
        text2: ended
          ? 'If the last step did not finish, please do it again.'
          : 'For another 20 minutes.',
      });
    } catch (error: any) {
      const data = error.response?.data;
      if (data?.otpRequired) {
        // Too many wrong PINs, or signed in on another phone
        signInAgain(getErrorMessage(error, 'Please verify with an OTP'));
      } else if (data?.attemptsRemaining != null) {
        setWarning(`Wrong PIN. Attempts left: ${data.attemptsRemaining}`);
      } else {
        setWarning(getErrorMessage(error));
      }
      setCode(EMPTY_PIN);
      setAttempt(prev => prev + 1);
    } finally {
      setBusy(false);
    }
  };

  const text = {
    soon: {
      title: 'Your sign-in is ending',
      message: `It ends in ${left}. Enter your PIN to stay signed in.`,
      cancel: 'Not now',
      confirm: 'Stay Signed In',
    },
    beforeStart: {
      title: 'Enter your PIN first',
      message: `Your sign-in ends in ${left}, which may not be enough to finish. Enter your PIN, then try again.`,
      cancel: 'Cancel',
      confirm: 'Continue',
    },
    ended: {
      title: 'Your sign-in has ended',
      message:
        'Enter your PIN to carry on from this screen. If the last step did not finish, do it again.',
      cancel: 'Sign Out',
      confirm: 'Continue',
    },
  }[renewal];

  const cancel = () => {
    if (busy) {
      return;
    }
    if (ended) {
      signInAgain('Sign in with your PIN.');
    } else {
      dispatch(dismissRenewal());
    }
  };

  return (
    <Modal
      animationType="fade"
      transparent
      visible
      // Back closes a warning, but not the prompt after the end
      onRequestClose={() => !ended && cancel()}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.box}>
          <View style={[styles.badge, !ended && styles.badgeSoon]}>
            <Image source={WarningIcon} style={styles.icon} />
          </View>
          <Text style={styles.title}>{text.title}</Text>
          <Text style={styles.message}>{text.message}</Text>

          <View style={styles.pin}>
            <OtpInput
              key={attempt}
              secure
              warning={warning}
              numberOfRows={4}
              otpValues={code}
              onOtpChange={values => {
                setWarning('');
                setCode(values);
              }}
            />
          </View>

          <View style={styles.buttons}>
            <AppButton
              onPress={cancel}
              disabled={busy}
              textColor={Colors.text20}
              buttonColor={Colors.lightGrey}
              size="medium"
              style={styles.button}
              buttonText={text.cancel}
            />
            <AppButton
              onPress={renew}
              loading={busy}
              textColor={Colors.white}
              buttonColor={Colors.primaryColor}
              size="medium"
              style={styles.button}
              buttonText={text.confirm}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default SessionRenewal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  box: {
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    backgroundColor: Colors.white,
  },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${Colors.rejectedColor}1A`,
  },
  badgeSoon: {
    backgroundColor: `${Colors.appOrange}26`,
  },
  icon: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text10,
    textAlign: 'center',
  },
  message: {
    marginTop: 8,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text40,
    textAlign: 'center',
  },
  pin: {
    alignSelf: 'stretch',
    marginTop: 20,
  },
  buttons: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  button: {
    flex: 1,
    width: 'auto',
  },
});
