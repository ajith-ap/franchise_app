import React, { useEffect } from 'react';
import { NavigationContainer, Theme } from '@react-navigation/native';
import { CardStyleInterpolators, createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import Login from '../screens/login';
import Splash from '../screens/splash';
import SetLocation from '../screens/set_location';
import Home from '../screens/home';
import UpdateFood from '../screens/update_food';
import ViewBusiness from '../screens/view_business';
import DailyBusiness from '../screens/daily_business';
import CustomDateRange from '../screens/custom_date_range';
import CustomDateVendor from '../screens/custom_date_vendor';
import UpdatePage from '../screens/update_page';
import StopOrder from '../screens/stop_order';
import MachineUsers from '../screens/machine_users';
import Settings from '../screens/settings';
import ScanMachine from '../screens/scan_machine';
import Support from '../screens/support';
import TAndC from '../screens/t&c/Index';
import ScanSuccess from '../screens/scan_succesful';
import Profile from '../screens/profile';
import Ratings from '../screens/ratings';
import Complaints from '../screens/complaints';
import { navigationRef } from './navigationRef';
// import SelectMachine from '../screens/select_machine';

const Stack = createStackNavigator();


//{ theme }: { theme: Theme }
const StackNavigationContainer = () => {

  
  const screenOptions = {
    headerShown: false,
    cardStyle: { backgroundColor: 'white' },
    ...TransitionPresets.SlideFromRightIOS,
  };

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ ...screenOptions, cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter }}>
         {/* <Stack.Screen name="Splash" component={Splash} /> */}
         <Stack.Screen name="Login" component={Login} />
         <Stack.Screen name="SetLocation" component={SetLocation} />
         <Stack.Screen name="Home" component={Home} />
         <Stack.Screen name="UpdateFood" component={UpdateFood} />
         {/* The same screen, view only: no QR scan and no changes */}
         <Stack.Screen name="ViewFood" component={UpdateFood} />
         <Stack.Screen name="ViewBusiness" component={ViewBusiness} />
         <Stack.Screen name="DailyBusiness" component={DailyBusiness} />
         <Stack.Screen name="CustomDateRange" component={CustomDateRange} />
         <Stack.Screen name="CustomDateVendor" component={CustomDateVendor} />
         <Stack.Screen name="UpdatePage" component={UpdatePage} />
         <Stack.Screen name="StopOrder" component={StopOrder} />
         <Stack.Screen name="MachineUsers" component={MachineUsers} />
         <Stack.Screen name="Settings" component={Settings} />
         <Stack.Screen name="ScanMachine" component={ScanMachine} />
         <Stack.Screen name="ScanSuccess" component={ScanSuccess}  />
         <Stack.Screen name="TAndC" component={TAndC} />
         <Stack.Screen name="Support" component={Support} />
         <Stack.Screen name="Profile" component={Profile} />
         <Stack.Screen name="Ratings" component={Ratings} />
         <Stack.Screen name="Complaints" component={Complaints} />
         {/* <Stack.Screen name="SelectMachine" component={SelectMachine} /> */}

      </Stack.Navigator>
    </NavigationContainer>
    
  );
};

export default StackNavigationContainer;