
import React, { useState } from 'react';

import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  PermissionsAndroid,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';

import { Colors } from '../../assets/colors';

import {
  BackButtonIcon,
  LocationIcon,
} from '../../assets/images';

import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../types';

import {
  UpdateLocation,
  UpdateLocationRequest,
} from '../../api/userService';

import { RootState } from '../../store';
import Toast from 'react-native-toast-message';
import { getErrorMessage, isSuccess } from '../../api/apiClient';

import Geolocation from 'react-native-geolocation-service';
import LottieView from 'lottie-react-native';

import { useDispatch, useSelector } from 'react-redux';
import { setSelectedMachine } from '../../store/slices/machineSlice';
import VerifyMachine from '../../components/VerifyMachine';
import { AppAppBar } from '../../components/AppAppBar';

type Props = {
  navigation: StackNavigationProp<RootStackParamList, 'SetLocation'>;
};

const SetLocation = ({ navigation }: Props) => {
  const [selectMachine, setSelectMachine] = useState<any>(null);

  const [gpsLongitude, setGpsLongitude] = useState<number | null>(null);
  const [gpsLatitude, setGpsLatitude] = useState<number | null>(null);

  // Screen loading: QR verification screen
  const [loading, setLoading] = useState(true);

  // Separate button loading states
  const [locationLoading, setLocationLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  const [scanCompleted, setScanCompleted] = useState(false);

  // Existing Lottie animation states
  const [payloadd, setpayloadd] = useState(false);
  const [payloaddgot, setpayloaddgot] = useState(false);

  // True while the user is replacing an already saved location
  const [editingLocation, setEditingLocation] = useState(false);

  const dispatch = useDispatch();

  const selecteddetails = useSelector(
    (state: RootState) => state.machine
  );

  const selectedMachine = useSelector(
    (state: RootState) => state.machine.selectedMachine
  );

  const handlePress = () => {
    navigation.navigate('Home');
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '';

    const date = new Date(dateString);

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}-${month}-${year}`;
  };

  // Get current GPS location
  const handleSelectLocation = (): Promise<{
    gpsLatitude: number;
    gpsLongitude: number;
  }> => {
    return new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(
        position => {
          resolve({
            gpsLatitude: position.coords.latitude,
            gpsLongitude: position.coords.longitude,
          });
        },
        error => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 10000,
        }
      );
    });
  };

  // Request location permission
  const requestLocationPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'App needs access to your location',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );

        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (error) {
        console.warn('Permission error:', error);
        return false;
      }
    }

    return true;
  };

  // Reset location screen after machine verification
  const saveMachineLocation = () => {
    setpayloadd(false);
    setpayloaddgot(false);
    setGpsLatitude(null);
    setGpsLongitude(null);
  };

  // Tap on the saved location's map: start the update flow
  const startUpdateLocation = () => {
    saveMachineLocation();
    setEditingLocation(true);
  };

  // Cancel the update: back to the saved location
  const cancelUpdateLocation = () => {
    if (locationLoading || saveLoading) return;
    saveMachineLocation();
    setEditingLocation(false);
  };

  // Add Location button
  const AddMachineLocation = async () => {
    if (locationLoading) return;

    try {
      setLocationLoading(true);
      setpayloadd(true);
      setpayloaddgot(false);

      const hasPermission = await requestLocationPermission();

      if (!hasPermission) {
        Toast.show({
          type: 'error',
          text1: 'Permission Denied',
          text2: 'Location permission is required',
        });
        return;
      }

      // Fetch GPS coordinates
      const location = await handleSelectLocation();

      setGpsLatitude(location.gpsLatitude);
      setGpsLongitude(location.gpsLongitude);

      // Show Save button after location is fetched
      setpayloaddgot(true);

    } catch (error) {
      console.log('Location error:', error);

      Toast.show({
        type: 'error',
        text1: 'Location Error',
        text2: 'Unable to fetch location. Please try again.',
      });

    } finally {
      setLocationLoading(false);
    }
  };

  // Save Location API
  const saveLocation = async () => {
    if (saveLoading) return;

    try {
      if (gpsLatitude === null || gpsLongitude === null) {
        Toast.show({
          type: 'error',
          text1: 'Location Missing',
          text2: 'Please fetch your location first.',
        });
        return;
      }

      const machineID =
        selecteddetails?.selectedMachine?.machineID;

      if (machineID == null) {
        Toast.show({
          type: 'error',
          text1: 'Missing Details',
          text2: 'Please select a machine.',
        });
        return;
      }

      setSaveLoading(true);

      const payload: UpdateLocationRequest = {
        machineID,
        machineLocationDetails: {
          gpsLongitude,
          gpsLatitude,
        },
      };

      const res = await UpdateLocation(payload);

      if (isSuccess(res)) {
        Toast.show({
          type: 'success',
          text1: editingLocation ? 'Location Updated' : 'Location Saved',
          text2: 'Machine location updated successfully',
        });

        // Show the new location. The old address no longer matches it,
        // so the coordinates are shown until the machine is loaded again.
        const updatedMachine = {
          ...selectMachine,
          gpsLatitude,
          gpsLongitude,
          addressLocation: undefined,
          addressPlace: undefined,
          addressDistrict: undefined,
          addressState: undefined,
        };

        setSelectMachine(updatedMachine);

        if (selectedMachine) {
          dispatch(setSelectedMachine({ ...selectedMachine, gpsLatitude, gpsLongitude }));
        }

        setEditingLocation(false);
        saveMachineLocation();
      } else {
        Toast.show({
          type: 'error',
          text1: 'Update Failed',
          text2: res?.message || 'Unable to update machine location.',
        });
      }

    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: getErrorMessage(error, 'Unable to save machine location.'),
      });

    } finally {
      setSaveLoading(false);
    }
  };

  // After the QR code on the machine is scanned
  const handleVerified = () => {
    setScanCompleted(true);
    setSelectMachine(selectedMachine);

    Alert.alert('Success', 'Machine Verified');

    setLoading(false);

    saveMachineLocation();
  };

  const isActive = selectMachine?.machineStatus === 'A';

  const hasSavedLocation =
    selectMachine?.gpsLatitude != null && selectMachine?.gpsLongitude != null;

  const showSavedLocation = hasSavedLocation && !editingLocation;

  const savedAddress = [
    selectMachine?.addressLocation,
    selectMachine?.addressPlace,
    selectMachine?.addressDistrict,
    selectMachine?.addressState,
  ]
    .filter(Boolean)
    .join(', ');

  if (loading) {
    return (
      <VerifyMachine
        title="Machine Info"
        machineName={selectedMachine?.machineName}
        machineID={selectedMachine?.machineID}
        description="Scan the QR code attached to the vending machine to see and update its location."
        onVerified={handleVerified}
      />
    );
  }

  return (
    <View style={styles.fullcontainer}>
    <AppAppBar text="Machine Info" />
    <ScrollView contentContainerStyle={styles.content}>
      {/* Main Location Screen */}
        <View>

          {/* Machine Information */}
          <View style={styles.card}>
            <Text style={styles.cardLabel}>MACHINE</Text>
            <Text style={styles.machineName} numberOfLines={2}>
              {selectMachine?.machineName ?? 'Select Machine'}
            </Text>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Start Date</Text>
              <Text style={styles.infoValue}>
                {selectMachine?.machineIssueDate
                  ? formatDate(selectMachine.machineIssueDate)
                  : 'DD/MM/YYYY'}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Status Date</Text>
              <Text style={styles.infoValue}>
                {selectMachine?.machineStatusUpdateDate
                  ? formatDate(selectMachine.machineStatusUpdateDate)
                  : 'DD/MM/YYYY'}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Status</Text>
              <View style={[styles.statusChip, !isActive && styles.statusChipInactive]}>
                <View style={[styles.statusDot, !isActive && styles.statusDotInactive]} />
                <Text style={[styles.statusText, !isActive && styles.statusTextInactive]}>
                  {isActive ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>
          </View>

          {/* Location */}
          <View style={styles.card}>

            {/* Location Heading */}
            {editingLocation ? (
              <>
                <Text style={styles.sectionTitle}>
                  Update Location
                </Text>

                <Text style={styles.sectionDesc}>
                  Stand next to the machine and fetch your current GPS location to replace the saved one.
                </Text>
              </>
            ) : !hasSavedLocation ? (
              <>
                <Text style={styles.sectionTitle}>
                  Select Location
                </Text>

                <Text style={styles.sectionDesc}>
                  Please grant permission for your GPS to access your precise location.
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.sectionTitle}>
                  Location
                </Text>

                <Text style={styles.sectionDesc}>
                  Your submitted location. Tap the map to update it.
                </Text>
              </>
            )}

            {/* Location Content */}
            {showSavedLocation ? (
              <>
                <TouchableOpacity
                  style={styles.mapView}
                  onPress={startUpdateLocation}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Update location"
                >
                  <Image
                    source={require('../../assets/images/map_location.png')}
                    style={styles.mapImage}
                    resizeMode="cover"
                  />

                  <View style={styles.mapHint}>
                    <Image style={styles.mapHintIcon} source={LocationIcon} />
                    <Text style={styles.mapHintText}>Tap to update location</Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.addressContainer}>
                  <Image
                    style={styles.locationIcon}
                    source={LocationIcon}
                  />

                  <Text style={styles.addressText}>
                    {savedAddress ||
                      `${selectMachine?.gpsLatitude}, ${selectMachine?.gpsLongitude}`}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.button}
                  onPress={handlePress}
                  activeOpacity={0.8}
                >
                  <Text style={styles.buttonText}>GO</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* Map / Animation */}
                <View style={styles.mapView}>
                  {!payloadd ? (
                    <LottieView
                      source={require('../../assets/gif/location.json')}
                      autoPlay
                      loop
                      style={styles.lottie}
                    />
                  ) : payloaddgot ? (
                    <Image
                      source={require('../../assets/images/map_location.png')}
                      style={styles.mapImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <LottieView
                      source={require('../../assets/gif/Sonar.json')}
                      autoPlay
                      loop
                      style={styles.lottie}
                    />
                  )}
                </View>

                {payloadd && payloaddgot && (
                  <View style={styles.addressContainer}>
                    <Image
                      style={styles.locationIcon}
                      source={LocationIcon}
                    />

                    <Text style={styles.addressText}>
                      {gpsLatitude}, {gpsLongitude}
                    </Text>
                  </View>
                )}

                {/* BUTTON SECTION */}
                {!payloaddgot ? (
                  // Add Location / Fetching Location
                  <TouchableOpacity
                    style={[
                      styles.button,
                      locationLoading && styles.disabledButton,
                    ]}
                    onPress={AddMachineLocation}
                    disabled={locationLoading}
                    activeOpacity={0.8}
                  >
                    {locationLoading ? (
                      <View style={styles.buttonContent}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.text10}
                        />

                        <Text style={styles.buttonText}>
                          Fetching Location...
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.buttonText}>
                        Add Location
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  // Save / Saving
                  <TouchableOpacity
                    style={[
                      styles.button,
                      saveLoading && styles.disabledButton,
                    ]}
                    onPress={saveLocation}
                    disabled={saveLoading}
                    activeOpacity={0.8}
                  >
                    {saveLoading ? (
                      <View style={styles.buttonContent}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.text10}
                        />

                        <Text style={styles.buttonText}>
                          Saving...
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.buttonText}>
                        Save
                      </Text>
                    )}
                  </TouchableOpacity>
                )}

                {editingLocation && (
                  <TouchableOpacity
                    style={styles.cancelLink}
                    onPress={cancelUpdateLocation}
                    disabled={locationLoading || saveLoading}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cancelLinkText}>
                      Cancel, keep saved location
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
    </ScrollView>
    </View>
  );
};

export default SetLocation;

const styles = StyleSheet.create({
  fullcontainer: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },

  content: {
    padding: 16,
    paddingBottom: 30,
  },

  // CARDS

  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    elevation: 2,
  },

  cardLabel: {
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text40,
  },

  machineName: {
    marginTop: 4,
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.borderColor,
    marginVertical: 12,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
  },

  infoLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    color: Colors.text40,
  },

  infoValue: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text20,
  },

  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: `${Colors.statusGreen}1A`,
  },

  statusChipInactive: {
    backgroundColor: `${Colors.rejectedColor}1A`,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
    backgroundColor: Colors.statusGreen,
  },

  statusDotInactive: {
    backgroundColor: Colors.rejectedColor,
  },

  statusText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.statusGreen,
  },

  statusTextInactive: {
    color: Colors.rejectedColor,
  },

  // LOCATION

  sectionTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text10,
  },

  sectionDesc: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text40,
    marginTop: 6,
  },

  mapView: {
    width: '100%',
    height: 190,
    backgroundColor: Colors.lightGrey,
    borderRadius: 14,
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  mapImage: {
    width: '100%',
    height: '100%',
  },

  mapHint: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },

  mapHintIcon: {
    width: 16,
    height: 16,
    resizeMode: 'contain',
    marginRight: 6,
  },

  mapHintText: {
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.text20,
  },

  cancelLink: {
    alignSelf: 'center',
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },

  cancelLinkText: {
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    color: Colors.text40,
    textDecorationLine: 'underline',
  },

  lottie: {
    width: 170,
    height: 170,
    alignSelf: 'center',
  },

  addressContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.infoContaienrColor,
  },

  locationIcon: {
    width: 20,
    height: 20,
    marginTop: 1,
    resizeMode: 'contain',
  },

  addressText: {
    flex: 1,
    fontFamily: 'Poppins-Regular',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text20,
    marginLeft: 8,
  },

  // BUTTONS

  button: {
    width: '100%',
    height: 56,
    borderRadius: 12,
    marginTop: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primaryColor,
  },

  disabledButton: {
    opacity: 0.6,
  },

  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  buttonText: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: Colors.text10,
    textAlign: 'center',
  },
});
