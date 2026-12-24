import {Image, ImageSourcePropType, StyleSheet, Text, View} from 'react-native';
import React from 'react';
import {Colors} from '../assets/colors';

type Props = {
  icon: ImageSourcePropType;
  title: string;
  text: string;
};

// Fills a screen that has nothing to show yet
const EmptyState = ({icon, title, text}: Props) => (
  <View style={styles.container}>
    <View style={styles.circle}>
      <Image source={icon} style={styles.icon} />
    </View>
    <Text style={styles.title}>{title}</Text>
    <Text style={styles.text}>{text}</Text>
  </View>
);

export default EmptyState;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: 130,
    height: 130,
    borderRadius: 65,
    marginBottom: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  icon: {
    width: 70,
    height: 70,
    resizeMode: 'contain',
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 19,
    color: Colors.text10,
    textAlign: 'center',
  },
  text: {
    marginTop: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text40,
    textAlign: 'center',
  },
});
