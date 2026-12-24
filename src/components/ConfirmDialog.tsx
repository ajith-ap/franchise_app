import {Image, Modal, StyleSheet, Text, View} from 'react-native';
import React from 'react';
import {Colors} from '../assets/colors';
import {WarningIcon} from '../assets/images';
import AppButton from './AppButton';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  loading?: boolean;
  // Good news: a green tick instead of the red warning
  success?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// "Are you sure?" popup in the app's style
const ConfirmDialog = ({
  visible,
  title,
  message,
  confirmText,
  cancelText = 'Cancel',
  loading = false,
  success = false,
  onCancel,
  onConfirm,
}: Props) => (
  <Modal
    animationType="fade"
    transparent
    visible={visible}
    onRequestClose={() => !loading && onCancel()}>
    <View style={styles.backdrop}>
      <View style={styles.box}>
        <View style={[styles.badge, success && styles.successBadge]}>
          {success ? (
            <Text style={styles.tick}>✓</Text>
          ) : (
            <Image source={WarningIcon} style={styles.icon} />
          )}
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>

        <View style={styles.buttons}>
          <AppButton
            onPress={onCancel}
            disabled={loading}
            textColor={Colors.text20}
            buttonColor={Colors.lightGrey}
            size="medium"
            style={styles.button}
            buttonText={cancelText}
          />
          <AppButton
            onPress={onConfirm}
            loading={loading}
            textColor={Colors.white}
            buttonColor={success ? Colors.primaryColor : Colors.rejectedColor}
            size="medium"
            style={styles.button}
            buttonText={confirmText}
          />
        </View>
      </View>
    </View>
  </Modal>
);

export default ConfirmDialog;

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
  successBadge: {
    backgroundColor: Colors.primaryColor,
  },
  tick: {
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    color: Colors.white,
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
