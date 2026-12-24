import {
  Image,
  ImageSourcePropType,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React from 'react';
import {Colors} from '../assets/colors';

type Props = {
  icon: ImageSourcePropType;
  text: string;
  description?: string;
  // Red text, for actions such as Logout
  danger?: boolean;
  onPress: () => void;
};

// A card-style row that opens a screen or runs an action
const MenuRow = ({icon, text, description, danger, onPress}: Props) => (
  <TouchableOpacity
    onPress={onPress}
    style={styles.row}
    activeOpacity={0.8}
    accessibilityRole="button">
    <View style={styles.iconBox}>
      <Image source={icon} style={styles.icon} />
    </View>
    <View style={styles.texts}>
      <Text style={[styles.text, danger && styles.danger]}>{text}</Text>
      {!!description && <Text style={styles.description}>{description}</Text>}
    </View>
    <Text style={[styles.arrow, danger && styles.danger]}>›</Text>
  </TouchableOpacity>
);

export default MenuRow;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.lightGrey,
  },
  icon: {
    width: 34,
    height: 34,
    resizeMode: 'contain',
  },
  texts: {
    flex: 1,
    marginLeft: 14,
  },
  text: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text10,
  },
  description: {
    marginTop: 3,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    lineHeight: 18,
    color: Colors.text40,
  },
  arrow: {
    marginLeft: 8,
    fontFamily: 'Inter-Medium',
    fontSize: 26,
    color: Colors.text40,
  },
  danger: {
    color: Colors.rejectedColor,
  },
});
