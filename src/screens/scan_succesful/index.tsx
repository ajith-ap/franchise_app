import {Image, ScrollView, StyleSheet, Text, View} from 'react-native';
import React from 'react';
import {StackNavigationProp} from '@react-navigation/stack';
import {AppAppBar} from '../../components/AppAppBar';
import AppButton from '../../components/AppButton';
import AppDropDown from '../../components/AppDropDown';
import {Group} from '../../assets/images';
import {Colors} from '../../assets/colors';
import {RootStackParamList} from '../../types';

type Props = {
  navigation: StackNavigationProp<RootStackParamList, 'ScanSuccess'>;
};

const ScanSuccess = ({navigation}: Props) => (
  <View style={styles.screen}>
    <AppAppBar text="Scan Machine" />
    <ScrollView contentContainerStyle={styles.content}>
      <AppDropDown />
      <View style={styles.card}>
        <Image source={Group} style={styles.image} />
        <Text style={styles.title}>Scan Completed Successfully</Text>
        <Text style={styles.text}>
          Please forward this scanned QR code to the Monkey Pan Network.
        </Text>
        <AppButton
          onPress={() => navigation.navigate('ViewBusiness')}
          width="100%"
          textColor={Colors.white}
          buttonText="Sent"
        />
      </View>
    </ScrollView>
  </View>
);

export default ScanSuccess;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  content: {
    padding: 16,
    alignItems: 'center',
  },
  card: {
    alignSelf: 'stretch',
    marginTop: 8,
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },
  image: {
    width: '100%',
    height: 220,
    resizeMode: 'contain',
  },
  title: {
    marginTop: 16,
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
    textAlign: 'center',
  },
  text: {
    marginTop: 8,
    marginBottom: 24,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
    textAlign: 'center',
  },
});
