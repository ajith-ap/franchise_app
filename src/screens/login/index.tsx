import {
  BackHandler,
  Image,
  Modal,
  ScrollView,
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
import { CONTENT_HEIGHT, WIN_HEIGHT, WIN_WIDTH } from '../../utils/constant';
import SizedBox from '../../components/SizedBox';
import AppButton from '../../components/AppButton';
import OtpInput from '../../components/OtpInput';
import { LoginUser, SendUserOTP, VerifyUserOTP } from '../../api/userService';
import Toast from 'react-native-toast-message';
import { useAppDispatch } from '../../store';
import { setFranchisedetails } from '../../store/slices/machineSlice';



type Props = {
  navigation: StackNavigationProp<RootStackParamList, 'Splash'>;
};
const Login = ({ navigation }: Props) => {
  // let testOtp = 1234;

  const [isChecked, setIsChecked] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [otpValues, setOtpValues] = useState(Array(4).fill(''));
  const [otpWarning, setOtpWarning] = useState('');
  const dispatch = useAppDispatch();
  const [seconds, setSeconds] = useState(90);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [isHome, setIsHome] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mobileNo, setMobileNo] = useState<any>('');
  const [accept, setAccept] = useState(false);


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
    if (isHome) {
      setTimeout(() => {
        navigation.navigate("SetLocation")
      }, 1000)
    }

  }, [isHome])

  const acceptTerms = () => {
    setAccept(!accept);
  }


  const handleResend = () => {
    setIsTimerRunning(true);
    setSeconds(90);
    sendOtp(mobileNo);
  };
  const handleOtpChange = (newOtpValues: string[]) => {
    setOtpValues(newOtpValues);
  };

  const getOtp = async () => {
    if (!isChecked) {
      Toast.show({
        type: "error",
        text1: "Alert",
        text2: "Please Accept Terms & Conditions",
      });
      return;
    }

    const response = await LoginUser(username, password);
    if (response?.mobileNo) {
      setMobileNo(response?.mobileNo);
      sendOtp(response.mobileNo);
      setSeconds(90);
      dispatch(setFranchisedetails(response?.franchiseeId));

    }

  };

  const sendOtp = async (mobile: string) => {
    try {
      const response = await SendUserOTP(mobile);

      setPageIndex(1);
      setIsTimerRunning(true);
    } catch (error) {
      console.log("Error", error);
    }
  };

  const verifyOtp = async () => {
    let otpCode = parseInt(otpValues.join(''), 10);
    try {
      const response = await VerifyUserOTP(mobileNo, otpCode);
      if (response?.returnCode == 0) {
        setPageIndex(2);
        setIsHome(true);
      }
    } catch (error) {
      console.log("Error", error);
    }

  };


  useEffect(() => {
    const backAction = () => {
      if (pageIndex == 1) {
        setPageIndex(0);
      }
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, []);
  const maskedMobile =
    mobileNo?.length >= 3
      ? '*******' + mobileNo.slice(-3)
      : mobileNo;


  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <Modal
  visible={accept}
  transparent
  animationType="slide"
  onRequestClose={() => setAccept(false)}
>
  <View
    style={{
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0,0,0,0.5)',
    }}>
    <View
      style={{
        width: '90%',
        maxHeight: '80%',
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 20,
      }}>

      <Text
        style={{
          fontSize: 22,
          fontWeight: 'bold',
          marginBottom: 15,
        }}>
        Terms & Conditions
      </Text>

      <ScrollView showsVerticalScrollIndicator={false}>

        <Text style={{fontSize:16,lineHeight:24,color:'#333'}}>

1. Use this application only for authorized business purposes.

{"\n\n"}2. Keep your login credentials confidential.

{"\n\n"}3. Do not share machine QR codes with unauthorized persons.

{"\n\n"}4. Food stock updates should be accurate.

{"\n\n"}5. The company is not responsible for incorrect data entered by users.

{"\n\n"}6. Misuse of the application may result in suspension of your account.

{"\n\n"}7. By continuing, you agree to follow all company policies and future updates.

        </Text>

      </ScrollView>

      <TouchableOpacity
        onPress={() => setAccept(false)}
         style={
        styles.butoncontainer}>
        <Text
          style={{
            color: '#fff',
            fontWeight: 'bold',
            fontSize: 16,
          }}>
          Close
        </Text>
      </TouchableOpacity>

    </View>
  </View>
</Modal>
      <View style={styles.container}>
        <AppName isColor />
        <SizedBox height={WIN_HEIGHT * 0.005} />

        {pageIndex == 0 ? (
          <>
            <Image source={machineIcon} style={styles.imageStyle} />
            <View style={styles.subcontainer}>
              <TextInput
                style={styles.input}
                placeholder="Enter username"
                placeholderTextColor="#999"
                value={username}
                onChangeText={(e: any) => setUsername(e)}
                autoCapitalize="none"
              />
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor="#999"
                value={password}
                onChangeText={(e: any) => setPassword(e)}
                secureTextEntry={true}
              />
              <View style={styles.termsContainer}>
                <TouchableOpacity
                  onPress={() => setIsChecked(!isChecked)}
                  style={styles.checkBox}>
                  {isChecked && (
                    <Image
                      source={CheckIcon}
                      style={{ width: 12, resizeMode: 'contain' }}
                    />
                  )}
                </TouchableOpacity>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TouchableOpacity onPress={() => acceptTerms()}>
                    <Text
                      style={{
                        color: '#007AFF',
                        textDecorationLine: 'underline',
                        fontWeight: '600',
                        marginLeft: 10
                      }}>
                      Accept Terms & Conditions
                    </Text>
                  </TouchableOpacity>
                </View>
              </View></View>
          </>
        ) : pageIndex == 1 ? (
          <View style={styles.contentContainer}>
            <Text style={[styles.typeTextStyle]}>OTP verification</Text>
            <Text style={styles.descTextStyle}>
              Enter the OTP sent to
              <Text style={styles.descTextStyleBold}> +91 {maskedMobile}</Text>
            </Text>
            <OtpInput
              warning={otpWarning}
              numberOfRows={4}
              otpValues={otpValues}
              onOtpChange={handleOtpChange}
            />
            <SizedBox height={WIN_HEIGHT * 0.05} />
            <Text style={styles.descTextStyle}>
              {seconds === 0
                ? 'Didn’t Receive Code?'
                : 'Resend Authorisation code in :'}
              <Text
                onPress={() => {
                  if (seconds === 0) {
                    handleResend();
                  }
                }}
                style={[
                  { fontSize: 18, fontFamily: 'Inter-Bold' },
                  seconds === 0 && { color: Colors.primaryColor },
                ]}>
                {seconds === 0 ? '  Resend Code' : ' ' + seconds + ' Sec'}
              </Text>
            </Text>
          </View>
        ) : pageIndex == 2 ? (
          <View style={styles.contentContainer}>
            <Image
              source={OtpVerifySuccessIcon}
              style={{ height: 200, resizeMode: 'contain' }}
            />
            <Text style={styles.verifyText}>Verified</Text>
            <Text style={styles.successText}>Successfully!</Text>
          </View>
        ) : (
          <View style={styles.contentContainer}>
            <Image
              source={OopsIcon}
              style={{ height: 110, resizeMode: 'contain' }}
            />
            <Text style={[styles.successText, { fontFamily: 'Poppins-SemiBold' }]}>Oops!</Text>
            <Text style={styles.oopsDesc}>
              It looks like this number isn't in MonkeyPot system. Please check
              and confirm the phone number.
            </Text>
          </View>
        )}

        {!(pageIndex === 2) && (
          <AppButton
            onPress={() => {
              if (pageIndex == 0) {
                getOtp();
              } else if (pageIndex == 1) {
                verifyOtp();
              } else {
                setPageIndex(0);
              }
            }}
            width={WIN_WIDTH * 0.6}
            bottomZero
            buttonText={
              pageIndex == 0 ? 'Login' : pageIndex == 1 ? 'Verify' : 'Done'
            }
          />

        )}
      </View>
    </ScrollView>
  );
};

export default Login;

const styles = StyleSheet.create({
  container: {
    height: CONTENT_HEIGHT,
    backgroundColor: Colors.white,
    paddingVertical: 20,
    alignItems: 'center',
  },
  subcontainer: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    marginTop: -40
  },
  butoncontainer: {
    marginTop: 20,
           backgroundColor:Colors.primaryColor,
          padding: 15,
          borderRadius: 8,
          alignItems: 'center',

  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 12,
    marginBottom: 15,
    borderRadius: 8,
    width: WIN_WIDTH * 0.85,
    color: "#000"
  },
  imageStyle: {
    resizeMode: 'contain',
    width: WIN_WIDTH * 0.85,
  },
  termsContainer: {
    width: WIN_WIDTH * 0.85,
    // marginTop: -30,
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  checkBox: {
    height: 24,
    width: 24,
    borderWidth: 2,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 5,
  },
  terms: {
    fontSize: 15,
    fontFamily: 'Poppins-Medium',
    color: Colors.text20,
    marginLeft: 10,
  },
  typeTextStyle: {
    fontSize: 24,
    color: Colors.text20,
    fontFamily: 'Inter-Bold',
    marginBottom: 20,
  },
  descTextStyle: {
    fontFamily: 'Inter-Medium',
    color: Colors.text20,
    fontSize: 15,
    marginBottom: 20,
  },
  descTextStyleBold: { fontFamily: 'Inter-SemiBold', fontSize: 16 },
  contentContainer: {
    // backgroundColor:'grey',
    alignItems: 'center',
    top: WIN_HEIGHT * 0.11,
  },
  verifyText: {
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    marginTop: 15,
    color: Colors.text40,
  },
  successText: {
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    color: Colors.text20,
    marginTop: 15,
  },
  oopsDesc: {
    width: WIN_WIDTH * .85,
    fontSize: 18,
    fontFamily: "Poppins-Medium",
    color: Colors.text40,
    textAlign: "center",
    marginTop: 15,
  }
});
