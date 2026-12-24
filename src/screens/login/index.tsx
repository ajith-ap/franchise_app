import {
  ActivityIndicator,
  BackHandler,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useEffect, useState } from 'react';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../types';
import { Colors } from '../../assets/colors';
import { AppName } from '../../components/AppName';
import {
  CheckIcon,
  OopsIcon,
  OtpVerifySuccessIcon,
  machineIcon,
} from '../../assets/images';
import AppButton from '../../components/AppButton';
import OtpInput from '../../components/OtpInput';
import {
  AuthTokenResponse,
  GetLoginMethod,
  LoginWithPIN,
  SendUserOTP,
  SetPIN,
  VerifyUserOTP,
} from '../../api/userService';
import { getErrorMessage } from '../../api/apiClient';
import Toast from 'react-native-toast-message';
import { useAppDispatch } from '../../store';
import { setSession } from '../../store/slices/authSlice';
import { signInEndsAt } from '../../utils/session';
import {
  getDeviceId,
  getSavedMobileNumber,
  saveMobileNumber,
} from '../../utils/storage';

type Step =
  | 'loading'
  | 'mobile'
  | 'otp'
  | 'setPin'
  | 'confirmPin'
  | 'pin'
  | 'success'
  | 'notFound';

const EMPTY_CODE = Array(4).fill('');

const BUTTON_TEXT: Partial<Record<Step, string>> = {
  mobile: 'Login',
  otp: 'Verify',
  setPin: 'Continue',
  confirmPin: 'Save PIN',
  pin: 'Login',
  notFound: 'Done',
};


type Props = {
  navigation: StackNavigationProp<RootStackParamList, 'Splash'>;
};
const Login = ({ navigation }: Props) => {
  const [isChecked, setIsChecked] = useState(false);
  const [step, setStep] = useState<Step>('loading');
  // The digits typed on the current step: OTP or PIN
  const [code, setCode] = useState<string[]>(EMPTY_CODE);
  const [warning, setWarning] = useState('');
  // Changes the input's key, so each new attempt starts at the first box
  const [attempt, setAttempt] = useState(0);
  const [newPin, setNewPin] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useAppDispatch();
  const [seconds, setSeconds] = useState(90);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [mobileNo, setMobileNo] = useState('');
  const [accept, setAccept] = useState(false);

  const goTo = (nextStep: Step, message = '') => {
    setCode(EMPTY_CODE);
    setAttempt(prev => prev + 1);
    setWarning(message);
    setStep(nextStep);
  };

  const showError = (message: string) => {
    Toast.show({ type: 'error', text1: 'Alert', text2: message });
  };

  // A phone that has signed in before only needs the PIN
  useEffect(() => {
    const chooseLoginStep = async () => {
      let savedNumber: string | null = null;
      try {
        savedNumber = await getSavedMobileNumber();
        if (!savedNumber) {
          goTo('mobile');
          return;
        }
        setMobileNo(savedNumber);
        const method = await GetLoginMethod(savedNumber, await getDeviceId());
        goTo(method === 'PIN' ? 'pin' : 'mobile');
      } catch (error) {
        console.log('Login method error:', error);
        // LoginWithPIN still reports when an OTP is needed
        goTo(savedNumber ? 'pin' : 'mobile');
      }
    };

    chooseLoginStep();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isTimerRunning) {
      interval = setInterval(() => {
        setSeconds(prevSeconds => {
          if (prevSeconds === 0) {
            clearInterval(interval);
            setIsTimerRunning(false);
          }

          return prevSeconds > 0 ? prevSeconds - 1 : 0;
        });
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [isTimerRunning]);

  useEffect(() => {
    if (step !== 'success') {
      return;
    }
    const timer = setTimeout(() => {
      navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    }, 1000);

    return () => clearTimeout(timer);
  }, [step, navigation]);

  const acceptTerms = () => {
    setAccept(!accept);
  }


  const handleCodeChange = (newCode: string[]) => {
    setCode(newCode);
    setWarning('');
  };

  const sendOtp = async () => {
    try {
      await SendUserOTP(mobileNo);
      setSeconds(90);
      setIsTimerRunning(true);
      goTo('otp');
    } catch (error: any) {
      if (error.response?.status === 404) {
        goTo('notFound');
      } else {
        showError(getErrorMessage(error));
      }
    }
  };

  const requestOtp = async () => {
    if (mobileNo.length !== 10) {
      showError('Please enter a 10-digit mobile number');
      return;
    }
    if (!isChecked) {
      showError('Please Accept Terms & Conditions');
      return;
    }
    await sendOtp();
  };

  const verifyOtp = async (otpCode: string) => {
    try {
      const response = await VerifyUserOTP(
        mobileNo,
        otpCode,
        await getDeviceId(),
      );
      if (!response.setupToken) {
        setWarning(response.message || 'Unable to verify the OTP');
        return;
      }
      setSetupToken(response.setupToken);
      goTo('setPin');
    } catch (error) {
      goTo('otp', getErrorMessage(error));
    }
  };

  const startSession = (response: AuthTokenResponse) => {
    if (!response.accessToken) {
      setWarning(response.message || 'Unable to sign in');
      return false;
    }
    dispatch(
      setSession({
        accessToken: response.accessToken,
        userID: response.userID,
        firstName: response.firstName,
        lastName: response.lastName,
        endsAt: signInEndsAt(),
      }),
    );
    goTo('success');
    return true;
  };

  const restartWithOtp = (error: any) => {
    showError(getErrorMessage(error, 'Please verify with an OTP'));
    goTo('mobile');
  };

  const savePin = async (pin: string) => {
    if (pin !== newPin) {
      goTo('setPin', 'The PINs did not match. Please try again.');
      return;
    }
    try {
      const response = await SetPIN(pin, setupToken);
      if (startSession(response)) {
        // Signing in worked, so a storage failure only means an OTP next time
        saveMobileNumber(mobileNo).catch(error =>
          console.log('Save mobile number error:', error),
        );
      }
    } catch (error: any) {
      if (error.response?.data?.otpRequired) {
        restartWithOtp(error);
      } else {
        goTo('confirmPin', getErrorMessage(error));
      }
    }
  };

  const loginWithPin = async (pin: string) => {
    try {
      startSession(await LoginWithPIN(mobileNo, pin, await getDeviceId()));
    } catch (error: any) {
      const data = error.response?.data;
      if (data?.otpRequired) {
        restartWithOtp(error);
      } else if (data?.attemptsRemaining != null) {
        goTo('pin', `Wrong PIN. Attempts left: ${data.attemptsRemaining}`);
      } else {
        goTo('pin', getErrorMessage(error));
      }
    }
  };

  const submitStep = async () => {
    if (step === 'mobile') {
      await requestOtp();
      return;
    }
    if (step === 'notFound') {
      goTo('mobile');
      return;
    }

    // Kept as text: a code can start with 0
    const value = code.join('');
    if (!/^\d{4}$/.test(value)) {
      setWarning('Please enter all 4 digits');
      return;
    }

    if (step === 'otp') {
      await verifyOtp(value);
    } else if (step === 'setPin') {
      setNewPin(value);
      goTo('confirmPin');
    } else if (step === 'confirmPin') {
      await savePin(value);
    } else if (step === 'pin') {
      await loginWithPin(value);
    }
  };

  // Ignore taps while a request is running
  const runOnce = async (action: () => Promise<void>) => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await action();
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const backAction = () => {
      if (step === 'confirmPin') {
        goTo('setPin');
      } else if (step === 'otp' || step === 'setPin' || step === 'notFound') {
        goTo('mobile');
      }
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [step]);
  const maskedMobile =
    mobileNo?.length >= 3
      ? '*******' + mobileNo.slice(-3)
      : mobileNo;


  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      // The first tap on a button works while the keyboard is open
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <StatusBar backgroundColor={Colors.lightGrey} barStyle="dark-content" />

      <Modal
        visible={accept}
        transparent
        animationType="slide"
        onRequestClose={() => setAccept(false)}>
        <View style={styles.backdrop}>
          <View style={styles.termsBox}>
            <Text style={styles.termsTitle}>Terms & Conditions</Text>

            <ScrollView
              style={styles.termsScroll}
              showsVerticalScrollIndicator={false}>
              <Text style={styles.termsText}>
1. Use this application only for authorized business purposes.

{"\n\n"}2. Keep your login credentials confidential.

{"\n\n"}3. Do not share machine QR codes with unauthorized persons.

{"\n\n"}4. Food stock updates should be accurate.

{"\n\n"}5. The company is not responsible for incorrect data entered by users.

{"\n\n"}6. Misuse of the application may result in suspension of your account.

{"\n\n"}7. By continuing, you agree to follow all company policies and future updates.
              </Text>
            </ScrollView>

            <AppButton
              onPress={() => setAccept(false)}
              width="100%"
              size="medium"
              textColor={Colors.white}
              buttonText="Close"
            />
          </View>
        </View>
      </Modal>

      <AppName isColor />

      <View style={styles.card}>
        {step === 'loading' ? (
          <ActivityIndicator
            size="large"
            color={Colors.primaryColor}
            style={styles.loader}
          />
        ) : step === 'mobile' ? (
          <>
            <Image source={machineIcon} style={styles.imageStyle} />
            <Text style={styles.fieldLabel}>Mobile Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter Mobile Number"
              placeholderTextColor={Colors.text40}
              value={mobileNo}
              maxLength={10}
              onChangeText={(text: string) => setMobileNo(text.replace(/[^0-9]/g, ''))}
              autoCapitalize="none"
              keyboardType="phone-pad"
            />
            <View style={styles.termsContainer}>
              <TouchableOpacity
                onPress={() => setIsChecked(!isChecked)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 5 }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isChecked }}
                style={[styles.checkBox, isChecked && styles.checkBoxOn]}>
                {isChecked && (
                  <Image source={CheckIcon} style={styles.checkIcon} />
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => acceptTerms()}>
                <Text style={styles.termsLink}>Accept Terms & Conditions</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : step === 'otp' ? (
          <View style={styles.contentContainer}>
            <Text style={styles.typeTextStyle}>OTP verification</Text>
            <Text style={styles.descTextStyle}>
              Enter the OTP sent to
              <Text style={styles.descTextStyleBold}> +91 {maskedMobile}</Text>
            </Text>
            <OtpInput
              key={attempt}
              warning={warning}
              numberOfRows={4}
              otpValues={code}
              onOtpChange={handleCodeChange}
            />
            <Text style={[styles.descTextStyle, styles.resendText]}>
              {seconds === 0
                ? 'Didn’t Receive Code?'
                : 'Resend Authorisation code in :'}
              <Text
                onPress={() => {
                  if (seconds === 0) {
                    runOnce(sendOtp);
                  }
                }}
                style={[
                  styles.descTextStyleBold,
                  seconds === 0 && styles.resendLink,
                ]}>
                {seconds === 0 ? '  Resend Code' : ' ' + seconds + ' Sec'}
              </Text>
            </Text>
          </View>
        ) : step === 'setPin' || step === 'confirmPin' || step === 'pin' ? (
          <View style={styles.contentContainer}>
            <Text style={styles.typeTextStyle}>
              {step === 'setPin'
                ? 'Create your PIN'
                : step === 'confirmPin'
                ? 'Confirm your PIN'
                : 'Enter your PIN'}
            </Text>
            <Text style={styles.descTextStyle}>
              {step === 'setPin' ? (
                'Choose a 4-digit PIN for your next logins'
              ) : step === 'confirmPin' ? (
                'Enter the same PIN again'
              ) : (
                <>
                  Signing in as
                  <Text style={styles.descTextStyleBold}> +91 {maskedMobile}</Text>
                </>
              )}
            </Text>
            <OtpInput
              key={attempt}
              secure
              warning={warning}
              numberOfRows={4}
              otpValues={code}
              onOtpChange={handleCodeChange}
            />
            {step === 'pin' && (
              <Text style={styles.otpLink} onPress={() => goTo('mobile')}>
                Forgot PIN or use another number?
              </Text>
            )}
          </View>
        ) : step === 'success' ? (
          <View style={styles.contentContainer}>
            <Image source={OtpVerifySuccessIcon} style={styles.resultImage} />
            <Text style={styles.verifyText}>Verified</Text>
            <Text style={styles.successText}>Successfully!</Text>
          </View>
        ) : (
          <View style={styles.contentContainer}>
            <Image source={OopsIcon} style={styles.resultImage} />
            <Text style={styles.successText}>Oops!</Text>
            <Text style={styles.oopsDesc}>
              It looks like this number isn't in MonkeyPot system. Please check
              and confirm the phone number.
            </Text>
          </View>
        )}

        {BUTTON_TEXT[step] && (
          <AppButton
            onPress={() => runOnce(submitStep)}
            width="100%"
            textColor={Colors.white}
            loading={submitting}
            style={styles.submitButton}
            buttonText={submitting ? 'Please wait...' : BUTTON_TEXT[step]}
          />
        )}
      </View>
    </ScrollView>
  );
};

export default Login;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    marginTop: 24,
    padding: 20,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    elevation: 2,
  },
  loader: {
    marginVertical: 60,
  },
  contentContainer: {
    alignItems: 'center',
  },
  submitButton: {
    marginTop: 24,
  },

  // MOBILE NUMBER

  imageStyle: {
    alignSelf: 'center',
    width: '100%',
    height: 210,
    resizeMode: 'contain',
  },
  fieldLabel: {
    marginTop: 20,
    marginBottom: 6,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    letterSpacing: 0.5,
    color: Colors.text40,
  },
  input: {
    height: 54,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    borderRadius: 12,
    backgroundColor: Colors.white,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text10,
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
  },
  checkBox: {
    height: 24,
    width: 24,
    borderWidth: 2,
    borderRadius: 7,
    borderColor: Colors.text40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: {
    borderColor: Colors.primaryColor,
    backgroundColor: Colors.primaryColor,
  },
  checkIcon: {
    width: 12,
    height: 12,
    resizeMode: 'contain',
  },
  termsLink: {
    marginLeft: 10,
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.countButtonColor,
    textDecorationLine: 'underline',
  },

  // OTP AND PIN

  typeTextStyle: {
    marginTop: 4,
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },
  descTextStyle: {
    marginTop: 6,
    marginBottom: 24,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text40,
    textAlign: 'center',
  },
  descTextStyleBold: {
    fontFamily: 'Inter-Bold',
    color: Colors.text20,
  },
  resendText: {
    marginTop: 24,
    marginBottom: 0,
  },
  resendLink: {
    color: Colors.countButtonColor,
  },
  otpLink: {
    marginTop: 24,
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
    color: Colors.countButtonColor,
    textAlign: 'center',
  },

  // RESULT

  resultImage: {
    width: '100%',
    height: 150,
    resizeMode: 'contain',
  },
  verifyText: {
    marginTop: 16,
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
    color: Colors.text40,
  },
  successText: {
    marginTop: 6,
    fontFamily: 'Inter-Bold',
    fontSize: 26,
    color: Colors.text10,
  },
  oopsDesc: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
    textAlign: 'center',
  },

  // TERMS POPUP

  backdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  termsBox: {
    maxHeight: '85%',
    padding: 20,
    borderRadius: 20,
    backgroundColor: Colors.white,
  },
  termsTitle: {
    marginBottom: 12,
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text10,
  },
  termsScroll: {
    flexShrink: 1,
    marginBottom: 20,
  },
  termsText: {
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 23,
    color: Colors.text40,
  },
});
