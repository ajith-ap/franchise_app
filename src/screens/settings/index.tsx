import {ScrollView, StyleSheet, Text, View} from 'react-native';
import React, {useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {useSelector} from 'react-redux';
import {AppAppBar} from '../../components/AppAppBar';
import ConfirmDialog from '../../components/ConfirmDialog';
import MenuRow from '../../components/MenuRow';
import {
  HomeIcon,
  LogoutIcon,
  SupportIcon,
  TermsIcon,
  ContactUsIcon,
} from '../../assets/images';
import {Colors} from '../../assets/colors';
import {LogoutUser} from '../../api/userService';
import {RootState, useAppDispatch} from '../../store';
import {clearSession} from '../../store/slices/authSlice';
import {resetToLogin} from '../../navigations/navigationRef';
import {RootStackParamList} from '../../types';

const Settings = () => {
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const dispatch = useAppDispatch();
  const {firstName, lastName} = useSelector((state: RootState) => state.auth);
  const name = [firstName, lastName].filter(Boolean).join(' ');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const logout = async () => {
    setLoggingOut(true);
    try {
      await LogoutUser();
    } catch (error) {
      // Sign out on this device even if the server can't be reached
      console.log('Logout error:', error);
    }

    setConfirmOpen(false);
    dispatch(clearSession());
    resetToLogin();
  };

  return (
    <View style={styles.screen}>
      <AppAppBar text="Settings" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <Text style={styles.brand}>
            Monkey<Text style={styles.brandAccent}>Pot</Text>
          </Text>
          {!!name && <Text style={styles.signedIn}>Signed in as {name}</Text>}
        </View>

        <MenuRow onPress={() => navigation.pop()} text="Home" icon={HomeIcon} />
        <MenuRow
          onPress={() => navigation.navigate('Profile')}
          text="My Profile"
          description="Your name, e-mail and contact details"
          icon={ContactUsIcon}
        />
        <MenuRow
          onPress={() => navigation.navigate('Support')}
          text="Support"
          icon={SupportIcon}
        />
        <MenuRow
          onPress={() => navigation.navigate('TAndC')}
          text="Terms & Conditions"
          icon={TermsIcon}
        />
        <MenuRow
          danger
          onPress={() => setConfirmOpen(true)}
          text="Logout"
          icon={LogoutIcon}
        />
      </ScrollView>

      <ConfirmDialog
        visible={confirmOpen}
        title="Logout?"
        message="Are you sure you want to log out?"
        confirmText="Logout"
        loading={loggingOut}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={logout}
      />
    </View>
  );
};

export default Settings;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  content: {
    padding: 16,
  },
  banner: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderRadius: 18,
    backgroundColor: Colors.settingsHeaderColor,
  },
  brand: {
    fontFamily: 'AlfaSlabOne-Regular',
    fontSize: 30,
    color: Colors.primaryColor,
  },
  brandAccent: {
    color: Colors.appOrange,
  },
  signedIn: {
    marginTop: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: Colors.white,
    textAlign: 'center',
  },
});
