import {StyleSheet, View} from 'react-native';
import React from 'react';
import {AppAppBar} from '../../components/AppAppBar';
import EmptyState from '../../components/EmptyState';
import {SupportIcon} from '../../assets/images';
import {Colors} from '../../assets/colors';

const Support = () => (
  <View style={styles.screen}>
    <AppAppBar text="Support" />
    {/* TODO: add the support phone number and email */}
    <EmptyState
      icon={SupportIcon}
      title="Need help?"
      text="Support contact details will be added here soon."
    />
  </View>
);

export default Support;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
});
