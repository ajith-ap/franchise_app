import AsyncStorage from '@react-native-async-storage/async-storage';

const MOBILE_NUMBER_KEY = 'mobileNumber';
const DEVICE_ID_KEY = 'deviceId';

// Saved after the first OTP login, so later logins only need the PIN.
export const getSavedMobileNumber = () =>
  AsyncStorage.getItem(MOBILE_NUMBER_KEY);

export const saveMobileNumber = (mobileNumber: string) =>
  AsyncStorage.setItem(MOBILE_NUMBER_KEY, mobileNumber);

const createDeviceId = () =>
  'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );

// Created once per installation and reused: the server ties the PIN to it.
export const getDeviceId = async (): Promise<string> => {
  const saved = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (saved) {
    return saved;
  }

  const deviceId = createDeviceId();
  await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  return deviceId;
};
