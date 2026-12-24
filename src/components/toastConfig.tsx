import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {ToastConfig, ToastConfigParams} from 'react-native-toast-message';
import {Colors} from '../assets/colors';

const renderToast =
  (color: string, mark: string) =>
  ({text1, text2}: ToastConfigParams<unknown>) =>
    (
      <View style={[styles.toast, {borderLeftColor: color}]}>
        <View style={[styles.badge, {backgroundColor: color}]}>
          <Text style={styles.mark}>{mark}</Text>
        </View>
        <View style={styles.texts}>
          {!!text1 && <Text style={styles.title}>{text1}</Text>}
          {/* Messages from the server can be long */}
          {!!text2 && (
            <Text style={styles.message} numberOfLines={3}>
              {text2}
            </Text>
          )}
        </View>
      </View>
    );

// The look of every Toast.show() message
export const toastConfig: ToastConfig = {
  success: renderToast(Colors.statusGreen, '✓'),
  error: renderToast(Colors.rejectedColor, '!'),
  info: renderToast(Colors.countButtonColor, 'i'),
};

const styles = StyleSheet.create({
  toast: {
    width: '92%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderLeftWidth: 5,
    backgroundColor: Colors.white,
    elevation: 6,
    shadowColor: Colors.black,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 3},
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    color: Colors.white,
  },
  texts: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    color: Colors.text10,
  },
  message: {
    marginTop: 2,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    lineHeight: 18,
    color: Colors.text40,
  },
});
