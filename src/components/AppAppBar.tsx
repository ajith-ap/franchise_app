import {
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {Colors} from '../assets/colors';
import {BackButtonIcon, ShareIcon} from '../assets/images';

type Props = {
  text?: string;
  color?: string;
  // Line under the bar
  shade?: boolean;
  // Replaces the default "go back one screen"
  onBack?: () => void;
  // Shows a share button on the right
  onPress?: () => void;
};

// The header of every inner screen
export const AppAppBar = ({
  text,
  color = Colors.white,
  shade = true,
  onBack,
  onPress,
}: Props) => {
  const navigation = useNavigation();

  return (
    <View
      style={[
        styles.container,
        {backgroundColor: color},
        shade && styles.shade,
      ]}>
      <StatusBar backgroundColor={color} barStyle="dark-content" />

      <TouchableOpacity
        onPress={onBack ?? (() => navigation.goBack())}
        style={styles.button}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Back">
        <Image source={BackButtonIcon} style={styles.backIcon} />
      </TouchableOpacity>

      <Text style={styles.title} numberOfLines={1}>
        {text}
      </Text>

      {onPress ? (
        <TouchableOpacity
          onPress={onPress}
          style={styles.button}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Share">
          <Image source={ShareIcon} style={styles.shareIcon} />
        </TouchableOpacity>
      ) : (
        // Keeps the title centred
        <View style={styles.spacer} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  shade: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderColor,
  },
  button: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.lightGrey,
  },
  spacer: {
    width: 42,
  },
  backIcon: {
    width: 18,
    height: 18,
    // The arrow looks off-centre without this
    marginRight: 2,
    resizeMode: 'contain',
  },
  shareIcon: {
    width: 20,
    height: 20,
    resizeMode: 'contain',
  },
  title: {
    flex: 1,
    marginHorizontal: 12,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text10,
    textAlign: 'center',
  },
});
