import React, {useRef, useState} from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Camera} from 'react-native-camera-kit';
import {Colors} from '../assets/colors';
import {QrReaderIcon} from '../assets/images';
import {WIN_WIDTH} from '../utils/constant';
import {machineIdFromQr} from '../utils/qr';
import AppButton from './AppButton';
import {AppAppBar} from './AppAppBar';

type Props = {
  machineName?: string;
  // The QR code on the machine holds its machine ID
  machineID?: number;
  // Screen name for the header
  title: string;
  // What the scan is for, shown under the title
  description: string;
  onVerified: () => void;
};

// Asks the user to scan the QR code on the selected machine. Used before
// loading food and before changing a machine's location.
const VerifyMachine = ({
  title,
  machineName,
  machineID,
  description,
  onVerified,
}: Props) => {
  const [showScanner, setShowScanner] = useState(false);
  // The camera reports the same code many times; act on the first only
  const scanHandled = useRef(false);

  const startScan = () => {
    scanHandled.current = false;
    setShowScanner(true);
  };

  const onScan = (event: any) => {
    if (scanHandled.current) {
      return;
    }
    scanHandled.current = true;
    setShowScanner(false);

    const scannedID = machineIdFromQr(
      String(event?.nativeEvent?.codeStringValue ?? ''),
    );
    if (machineID != null && scannedID === machineID) {
      onVerified();
    } else if (scannedID === null) {
      Alert.alert(
        'Verification Failed',
        'This is not the QR code of a machine. Scan the QR code attached to the machine.',
      );
    } else {
      Alert.alert(
        'Verification Failed',
        `This QR code belongs to machine ${scannedID}, not to ${
          machineName ?? 'the selected machine'
        }.`,
      );
    }
  };

  return (
    <View style={styles.screen}>
      <AppAppBar text={title} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          {showScanner ? (
            <View style={styles.cameraFrame}>
              <Camera
                style={styles.camera}
                scanBarcode={true}
                onReadCode={onScan}
                showFrame
                laserColor={Colors.primaryColor}
                frameColor={Colors.white}
              />
            </View>
          ) : (
            <View style={styles.illustration}>
              <Image source={QrReaderIcon} style={styles.qrImage} />
            </View>
          )}

          <Text style={styles.title}>Verify Your Machine</Text>

          {machineName ? (
            <View style={styles.machineChip}>
              <View style={styles.machineDot} />
              <Text style={styles.machineText} numberOfLines={1}>
                {machineName}
              </Text>
            </View>
          ) : null}

          <Text style={styles.description}>
            {showScanner
              ? 'Point the camera at the QR code on the machine.'
              : description}
          </Text>

          {showScanner ? (
            <TouchableOpacity
              onPress={() => setShowScanner(false)}
              style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          ) : (
            <AppButton
              onPress={startScan}
              width="100%"
              textColor={Colors.white}
              buttonText="Scan Your Machine"
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default VerifyMachine;

const CARD_INNER_WIDTH = WIN_WIDTH - 32 - 48;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },

  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },

  card: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    elevation: 2,
  },

  illustration: {
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: Colors.infoContaienrColor,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  qrImage: {
    width: 110,
    height: 110,
    resizeMode: 'contain',
  },

  cameraFrame: {
    width: CARD_INNER_WIDTH,
    height: 300,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: Colors.primaryColor,
    marginBottom: 20,
  },

  camera: {
    flex: 1,
  },

  title: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  machineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: Colors.lightGrey,
  },

  machineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
    backgroundColor: Colors.primaryColor,
  },

  machineText: {
    flexShrink: 1,
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text20,
  },

  description: {
    marginTop: 12,
    marginBottom: 24,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
    textAlign: 'center',
  },

  cancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 30,
  },

  cancelText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: Colors.rejectedColor,
  },
});
