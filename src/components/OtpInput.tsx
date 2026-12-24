import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import React, { useRef, useEffect } from 'react';
import { Colors } from '../assets/colors';
import { InvalidIcon } from '../assets/images';

type OtpInputProps = {
  numberOfRows?: number;
  otpValues: string[];
  onOtpChange: (otpValues: string[]) => void;
  warning: string;
  secure?: boolean;
};

const OtpInput = (props: OtpInputProps) => {
  const { numberOfRows = 4, otpValues, onOtpChange, warning='', secure = false } = props;
  const textInputRefs = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    // Focus the first TextInput when the component mounts
    if (textInputRefs.current.length > 0 && textInputRefs.current[0]) {
      textInputRefs.current[0]?.focus();
    }
  }, []);

  const handleTextChange = (index: number, value: string) => {
    // Move focus to the next TextInput when the current one is filled
    if (index < textInputRefs.current.length - 1 && value !== '') {
      textInputRefs.current[index + 1]?.focus();
    }

    // Update the OTP value in the parent component
    const newOtpValues = [...otpValues];
    newOtpValues[index] = value;
    onOtpChange(newOtpValues);
  };

  const handleBackspace = (index: number) => {
    // Move focus to the previous TextInput when backspace is pressed on an empty field
    if (index > 0 && otpValues[index] === '') {
      textInputRefs.current[index - 1]?.focus();
    }

    // Clear the OTP value in the parent component
    const newOtpValues = [...otpValues];
    newOtpValues[index] = '';
    onOtpChange(newOtpValues);
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        {Array(numberOfRows)
          .fill(0)
          .map((_, i) => (
            <TextInput
              key={i}
              ref={(ref) => (textInputRefs.current[i] = ref)}
              onChangeText={(value) => handleTextChange(i, value)}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'Backspace') {
                  handleBackspace(i);
                }
              }}
              style={[
                styles.otpBox,
                !!otpValues[i] && styles.otpBoxFilled,
                warning !== '' && styles.otpBoxInvalid,
              ]}
              value={otpValues[i]}
              keyboardType="numeric"
              secureTextEntry={secure}
              maxLength={1}
            />
          ))}
      </View>
      {warning !== '' && (
        <View style={styles.warningContainer}>
          <Image source={InvalidIcon} style={styles.warningIcon} />
          <Text numberOfLines={3} style={styles.warningText}>
            {warning}
          </Text>
        </View>
      )}
    </View>
  );
};

export default OtpInput;

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'stretch',
  },
  container: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  otpBox: {
    flex: 1,
    maxWidth: 64,
    height: 64,
    padding: 0,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.lightGrey,
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
    textAlign: 'center',
  },
  otpBoxFilled: {
    borderColor: Colors.otpBoxBorderColor,
    backgroundColor: Colors.white,
  },
  otpBoxInvalid: {
    borderColor: Colors.rejectedColor,
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  warningIcon: {
    width: 16,
    height: 16,
    marginRight: 6,
    resizeMode: 'contain',
  },
  warningText: {
    flexShrink: 1,
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: Colors.rejectedColor,
  },
});
