import {Image, ScrollView, StyleSheet, Text, View} from 'react-native';
import React from 'react';
import {AppAppBar} from '../../components/AppAppBar';
import {AppName} from '../../components/AppName';
import AppButton from '../../components/AppButton';
import {AppUpdateIcon} from '../../assets/images';
import {Colors} from '../../assets/colors';

const UpdatePage = () => (
  <View style={styles.screen}>
    <AppAppBar text="Update App" />
    <ScrollView contentContainerStyle={styles.content}>
      <AppName isColor />
      <View style={styles.card}>
        <Image style={styles.image} source={AppUpdateIcon} />
        <Text style={styles.title}>Check for app update</Text>
        <Text style={styles.version}>Current Version : V2</Text>
        <AppButton
          onPress={() => {}}
          width="100%"
          textColor={Colors.white}
          buttonText="Check now"
        />
      </View>
    </ScrollView>
  </View>
);

export default UpdatePage;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  content: {
    flexGrow: 1,
    padding: 16,
    justifyContent: 'center',
  },
  card: {
    marginTop: 20,
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },
  image: {
    width: '100%',
    height: 190,
    resizeMode: 'contain',
  },
  title: {
    marginTop: 20,
    fontSize: 21,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },
  version: {
    marginTop: 6,
    marginBottom: 24,
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },
});
