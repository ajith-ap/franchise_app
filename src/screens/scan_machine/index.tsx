import {StyleSheet, View} from 'react-native';
import React from 'react';
import {AppAppBar} from '../../components/AppAppBar';
import EmptyState from '../../components/EmptyState';
import {ScanQrIcon} from '../../assets/images';
import {Colors} from '../../assets/colors';

const ScanMachine = () => (
  <View style={styles.screen}>
    <AppAppBar text="Scan Machine" />
    <EmptyState
      icon={ScanQrIcon}
      title="Scan Machine"
      text="Machine scanning will be available here."
    />
  </View>
);

export default ScanMachine;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
});
