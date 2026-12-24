import {ScrollView, StyleSheet, Text, View} from 'react-native';
import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {AppAppBar} from '../../components/AppAppBar';
import MenuRow from '../../components/MenuRow';
import {
  DailyBusinessIcon,
  DateRangeIcon,
  HelpIcon,
  SettledIcon,
  VendorIcon,
} from '../../assets/images';
import {Colors} from '../../assets/colors';
import {RootStackParamList} from '../../types';

const ViewBusiness = () => {
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();

  return (
    <View style={styles.screen}>
      <AppAppBar text="View Business" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Reports</Text>
        <MenuRow
          onPress={() => navigation.navigate('DailyBusiness')}
          text="Daily Business"
          description="Sales for a single day"
          icon={DailyBusinessIcon}
        />
        <MenuRow
          onPress={() => navigation.navigate('CustomDateRange')}
          text="Custom Date Range"
          description="Sales between two dates"
          icon={DateRangeIcon}
        />
        <MenuRow
          onPress={() => navigation.navigate('CustomDateVendor')}
          text="Date Range by Vendor"
          description="Sales between two dates for each vendor"
          icon={VendorIcon}
        />

        <Text style={[styles.title, styles.nextTitle]}>Customers</Text>
        <MenuRow
          onPress={() => navigation.navigate('Ratings')}
          text="Ratings"
          description="Stars and comments on the food and the service"
          icon={SettledIcon}
        />
        <MenuRow
          onPress={() => navigation.navigate('Complaints')}
          text="Complaints"
          description="What customers reported, and the answers"
          icon={HelpIcon}
        />
      </ScrollView>
    </View>
  );
};

export default ViewBusiness;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  content: {
    padding: 16,
  },
  nextTitle: {
    marginTop: 16,
  },
  title: {
    marginTop: 4,
    marginBottom: 12,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text20,
  },
});
