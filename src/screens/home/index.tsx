import {ActivityIndicator, Image, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import React, { useCallback, useEffect, useState }  from 'react';
import {WIN_WIDTH} from '../../utils/constant';
import {Colors} from '../../assets/colors';
import { BackHandler } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  SettingsIcon,
  StopOrderIcon,
  UpdateFoodIcon,
  ViewBusinessIcon,
  machineInfo,
  ViewFoodIcon,
  MachineUsersIcon,
} from '../../assets/images';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../types';
import { useSelector } from 'react-redux';
import store, { RootState, useAppDispatch } from '../../store';
import { Dropdown } from 'react-native-element-dropdown';
import { getMachineMapping } from '../../api/userService';
import {
  clearSelectedMachine,
  Machine,
  setSelectedMachine,
} from '../../store/slices/machineSlice';
import Toast from 'react-native-toast-message';
import ConfirmDialog from '../../components/ConfirmDialog';

type Props = {
  navigation: StackNavigationProp<RootStackParamList, 'Home'>;
}


type MenuScreen = 'SetLocation' | 'UpdateFood' | 'ViewBusiness' | 'StopOrder' | 'ViewFood' | 'MachineUsers' | 'Settings';

const menuList: {
  id: number;
  title: string;
  needsMachine: boolean;
  icon: any;
  color: string;
  screen: MenuScreen;
}[] = [
  {
    id: 1,
    title: 'Machine Info',
    needsMachine: true,
    icon: machineInfo,
    color: '#78BF7605',
    screen:'SetLocation',
  },
  {
    id: 2,
    title: 'Update Food',
    needsMachine: true,
    icon: UpdateFoodIcon,
    color: '#F8BA4B05',
    screen:'UpdateFood'
  },
  {
    id: 5,
    title: 'View Food',
    needsMachine: true,
    icon: ViewFoodIcon,
    color: '#98D5F705',
    screen:'ViewFood'
  },
  {
    id: 3,
    title: 'View Business',
    needsMachine: true,
    icon: ViewBusinessIcon,
    color: '#FE781705',
    screen:'ViewBusiness'
  },
  {
    id: 4,
    title: 'Stop Order',
    needsMachine: true,
    icon: StopOrderIcon,
    color: '#E54D3E04',
    screen:'StopOrder'
  },
  {
    id: 6,
    title: 'Machine Users',
    needsMachine: true,
    icon: MachineUsersIcon,
    // countButtonColor at 2% opacity, like the other cards' tints
    color: '#00525A05',
    screen:'MachineUsers'
  },
  // {
  //   id: 2,
  //   title: 'Settings',
  //   needsMachine: false,
  //   icon: SettingsIcon,
  //   color: '#A5A8E305',
  //   screen:'Settings'
  // },
];

const Home = ({navigation}: Props) => {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loadingMachines, setLoadingMachines] = useState(true);
  const firstName = useSelector((state: RootState) => state.auth.firstName);
  const [exitOpen, setExitOpen] = useState(false);

     const dispatch = useAppDispatch();
    
      useEffect(() => {
        fetchMachines();
      }, []);
    
      const fetchMachines = async () => {
        try {
          const res = await getMachineMapping();
          // A machine an admin took out of service (I) isn't shown
          const inService: Machine[] = (res.Data ?? []).filter(
            (machine: Machine) => machine.machineStatus !== 'I'
          );
          setMachines(inService);
          // The selected machine may have been taken out of service since
          const selectedID = store.getState().machine.selectedMachine?.machineID;
          if (selectedID && !inService.some(m => m.machineID === selectedID)) {
            dispatch(clearSelectedMachine());
          }
        } catch (error) {
          console.log("Error:", error);
        } finally {
          setLoadingMachines(false);
        }
      };
  
  const selectedMachine = useSelector(
  (state: RootState) => state.machine.selectedMachine
);

 const handleChange = (item: any) => {
    dispatch(setSelectedMachine(item));
  };

  const openScreen = (item: MenuItem) => {
    if (item.needsMachine && !selectedMachine) {
      Toast.show({
        type: 'error',
        text1: 'Select a machine',
        text2: 'Please select your machine from the list first.',
      });
      return;
    }
    navigation.navigate(item.screen);
  };
useFocusEffect(
  useCallback(() => {
    const onBackPress = () => {
      setExitOpen(true);

      return true; // Prevent default back action
    };

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onBackPress,
    );

    return () => subscription.remove();
  }, []),
);

  const role =
    selectedMachine?.mappingType === 'P'
      ? 'Owner'
      : selectedMachine?.mappingType === 'S'
      ? 'Operator'
      : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>

      <StatusBar backgroundColor={Colors.lightGrey} barStyle="dark-content" />

      <ConfirmDialog
        visible={exitOpen}
        title="Exit App?"
        message="Are you sure you want to exit?"
        cancelText="No"
        confirmText="Yes"
        onCancel={() => setExitOpen(false)}
        onConfirm={() => {
          setExitOpen(false);
          BackHandler.exitApp();
        }}
      />

      {/* GREETING */}
      <View style={styles.greetingRow}>
        <View style={styles.greetingTexts}>
          <Text style={styles.greeting} numberOfLines={1}>
            {firstName ? `Hello, ${firstName}` : 'Welcome'}
          </Text>
          <Text style={styles.subtitle}>What would you like to do today?</Text>
        </View>
        {/* Opens Settings: profile, support and logout */}
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Settings and profile"
          style={styles.avatar}>
          {firstName ? (
            <Text style={styles.avatarText}>{firstName[0].toUpperCase()}</Text>
          ) : (
            <Image source={SettingsIcon} style={styles.avatarIcon} />
          )}
        </TouchableOpacity>
      </View>

      {/* MACHINE SELECTOR */}
      <View style={styles.machineCard}>
        <View style={styles.machineHeader}>
          <Text style={styles.cardLabel}>YOUR MACHINE</Text>
          {role && (
            <View style={styles.roleChip}>
              <Text style={styles.roleText}>{role}</Text>
            </View>
          )}
        </View>

        <Dropdown
          style={[styles.dropdown, selectedMachine && styles.dropdownSelected]}
          selectedTextStyle={styles.selectedTextStyle}
          inputSearchStyle={styles.inputSearchStyle}
          data={machines}
          maxHeight={300}
          labelField="machineName"
          valueField="machineID"
          placeholder={
            loadingMachines
              ? 'Loading machines...'
              : machines.length
              ? 'Select your machine'
              : 'No machines assigned to you'
          }
          disable={loadingMachines || !machines.length}
          value={selectedMachine?.machineID ?? null}
          onChange={handleChange}
          placeholderStyle={styles.placeholderStyle}
          itemTextStyle={styles.itemTextStyle}
          // An owner or operator can work for several franchisees
          renderItem={(item: Machine, selected?: boolean) => (
            <View style={[styles.machineItem, selected && styles.machineItemSelected]}>
              <Text style={styles.itemTextStyle} numberOfLines={1}>
                {item.machineName}
              </Text>
              <Text style={styles.machineItemSub} numberOfLines={1}>
                {[item.franchiseeName, `ID ${item.machineID}`]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          )}
          containerStyle={styles.dropdownContainer}
          activeColor={Colors.infoContaienrColor}
          renderLeftIcon={() =>
            loadingMachines ? (
              <ActivityIndicator
                size="small"
                color={Colors.primaryColor}
                style={styles.dropdownIcon}
              />
            ) : (
              <Image source={machineInfo} style={styles.dropdownIcon} />
            )
          }
        />

        {!selectedMachine && !loadingMachines && machines.length > 0 && (
          <Text style={styles.hint}>
            Select a machine to unlock the options below.
          </Text>
        )}
      </View>

      {/* MENU */}
      <Text style={styles.sectionTitle}>Menu</Text>

      <View style={styles.homeIconGrid}>
       {
        menuList?.map((item, index) => (
          <HomeCard
            key={index}
            data={item}
            disabled={item.needsMachine && !selectedMachine}
            onPress={() => openScreen(item)}
          />
        ))
       }
      </View>
    </ScrollView>
  );
};

export default Home;

type MenuItem = (typeof menuList)[number];

type HomeCardProps = {
  data: MenuItem;
  // Shown faded until a machine is selected; a tap still explains why
  disabled: boolean;
  onPress: () => void;
};

const HomeCard = (props: HomeCardProps) => {
  const {data, disabled, onPress} = props;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={styles.homeIconContainer}>
      <View
        style={[
          styles.homeIconWrap,
          {backgroundColor: data?.color},
          disabled && styles.homeIconDisabled,
        ]}>

        <View style={styles.iconCircle}>
          <Image style={styles.homeIcon} source={data?.icon} />
        </View>
        <Text style={styles.homeTitle} numberOfLines={1}>
          {data?.title}
        </Text>

      </View>
    </TouchableOpacity>
  );
};

const CARD_WIDTH = (WIN_WIDTH - 32 - 12) / 2;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },

  content: {
    padding: 16,
    paddingBottom: 30,
  },

  // GREETING

  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  greetingTexts: {
    flex: 1,
  },

  avatar: {
    width: 48,
    height: 48,
    marginLeft: 12,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.countButtonColor,
  },

  avatarIcon: {
    tintColor: Colors.white,
    width: 22,
    height: 22,
    resizeMode: 'contain',
  },

  machineItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },

  machineItemSelected: {
    backgroundColor: Colors.infoContaienrColor,
  },

  machineItemSub: {
    marginTop: 2,
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  avatarText: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: Colors.white,
  },

  greeting: {
    fontSize: 26,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  subtitle: {
    marginTop: 4,
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  // MACHINE SELECTOR

  machineCard: {
    marginTop: 18,
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    elevation: 2,
  },

  machineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    minHeight: 24,
  },

  cardLabel: {
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text40,
  },

  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: Colors.countButtonColor,
  },

  roleText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: Colors.white,
  },

  dropdown: {
    height: 54,
    borderColor: Colors.borderColor,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: Colors.white,
  },

  dropdownSelected: {
    borderColor: Colors.primaryColor,
    backgroundColor: Colors.infoContaienrColor,
  },

  dropdownIcon: {
    width: 26,
    height: 26,
    marginRight: 10,
    resizeMode: 'contain',
  },

  dropdownContainer: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    overflow: 'hidden',
  },

  placeholderStyle: {
    color: Colors.text40,
    fontSize: 16,
    fontFamily: 'Inter-Medium',
  },

  selectedTextStyle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text10,
  },

  itemTextStyle: {
    color: Colors.text10,
    fontSize: 16,
  },

  inputSearchStyle: {
    height: 40,
    fontSize: 16,
    color: Colors.text10,
  },

  hint: {
    marginTop: 10,
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    color: Colors.appOrange,
  },

  // MENU

  sectionTitle: {
    marginTop: 24,
    marginBottom: 12,
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: Colors.text20,
  },

  homeIconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  homeIconContainer: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 0.95,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: Colors.white,
    elevation: 2,
  },

  homeIconWrap: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },

  homeIconDisabled: {
    opacity: 0.4,
  },

  iconCircle: {
    width: CARD_WIDTH * 0.5,
    height: CARD_WIDTH * 0.5,
    borderRadius: CARD_WIDTH * 0.25,
    backgroundColor: Colors.lightGrey,
    alignItems: 'center',
    justifyContent: 'center',
  },

  homeIcon: {
    width: '70%',
    height: '70%',
    resizeMode: 'contain',
  },

  homeTitle: {
    marginTop: 12,
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text10,
  },
});
