import React from 'react';
import {
  ActivityIndicator,
  DimensionValue,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import {WIN_WIDTH} from '../utils/constant';
import {Colors} from '../assets/colors';

// One set of sizes for every button in the app
const SIZES = {
  // Main action of a screen
  large: {height: 56, fontSize: 18, paddingHorizontal: 24},
  // Buttons side by side in a popup
  medium: {height: 50, fontSize: 16, paddingHorizontal: 16},
  // Buttons inside a small confirmation box
  small: {height: 44, fontSize: 15, paddingHorizontal: 12},
} as const;

export type AppButtonSize = keyof typeof SIZES;

type Props = {
  size?: AppButtonSize;
  // A number, or a percentage such as '100%'
  width?: DimensionValue;
  // height and fontSize override the size's values
  height?: number;
  fontSize?: number;
  borderRadius?: number;
  buttonText?: string;
  buttonColor?: string;
  textColor?: string;
  // Pins the button 30 from the bottom of its parent
  bottomZero?: boolean;
  onPress: () => void;
  disabled?: boolean;
  // Shows a spinner before the text and blocks presses
  loading?: boolean;
  // For layout, e.g. { flex: 1 } for buttons sharing a row
  style?: StyleProp<ViewStyle>;
};

const AppButton = ({
  size = 'large',
  width = WIN_WIDTH * 0.85,
  height,
  fontSize,
  borderRadius = 12,
  buttonText,
  buttonColor = Colors.primaryColor,
  textColor = Colors.text10,
  bottomZero,
  onPress,
  disabled = false,
  loading = false,
  style,
}: Props) => {
  const preset = SIZES[size];
  const textSize = fontSize ?? preset.fontSize;
  const blocked = disabled || loading;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={blocked}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={buttonText}
      accessibilityState={{disabled: blocked, busy: loading}}
      style={[
        styles.container,
        {
          width,
          height: height ?? preset.height,
          borderRadius,
          paddingHorizontal: preset.paddingHorizontal,
          backgroundColor: buttonColor,
        },
        disabled && !loading && styles.disabled,
        loading && styles.loading,
        bottomZero && styles.bottomZero,
        style,
      ]}>
      <View style={styles.content}>
        {loading && (
          <ActivityIndicator
            size="small"
            color={textColor}
            style={styles.spinner}
          />
        )}
        <Text
          style={[
            styles.text,
            {
              fontSize: textSize,
              lineHeight: Math.round(textSize * 1.4),
              color: textColor,
            },
          ]}
          // Long labels shrink a little instead of wrapping
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {buttonText}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export default AppButton;

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
  },
  text: {
    flexShrink: 1,
    fontFamily: 'Poppins-SemiBold',
    textAlign: 'center',
    // Poppins has tall built-in padding on Android; this centres it
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  spinner: {
    marginRight: 10,
  },
  disabled: {
    opacity: 0.5,
  },
  loading: {
    opacity: 0.8,
  },
  bottomZero: {
    position: 'absolute',
    bottom: 30,
  },
});
