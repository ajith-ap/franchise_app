import {
  Alert,
  Image,
  Modal,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, { useEffect, useState } from 'react';
import AppDropDown from '../../components/AppDropDown';
import apiClient from "../../api/apiClient";
import { WIN_HEIGHT, WIN_WIDTH } from '../../utils/constant';
import { Colors } from '../../assets/colors';
import { TouchableOpacity } from 'react-native-gesture-handler';
import { AddIcon } from '../../assets/images';
import SizedBox from '../../components/SizedBox';
import AppButton from '../../components/AppButton';
import { Dropdown } from 'react-native-element-dropdown';
import { getFoodResturantMapping, getResturantMapping, getSessionMapping, clearTrey, LoadFood, TrayDetails } from '../../api/userService';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import Toast from "react-native-toast-message";
import { Camera } from 'react-native-camera-kit';

type Props = {};

const UpdateFood = (props: Props) => {
  const [showUpdateFoodModal, setUpdateFoodModal] = useState(false);
  // const [selectFoodModal, setSelectFoodModal] = useState(false);
  // const [checktest, setChecktest] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [verify, setVerify] = useState(false);
  const [selectsession, setSelectSession] = useState<any[]>([]);
  const [resturant, setResturant] = useState<any[]>([]);
  const [food, setFood] = useState<any[]>([]);
  const [count, setCount] = useState<number>(0);
  const [selectedTray, setSelectedTray] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const fooddet = [{ ResturantId: 0, SessionID: 0, SelectedFoodID: 0, foodResturantID: 0 }];
  const [addfoodTray, setAddfoodTray] = useState(fooddet);
  const [tray1, setTray1] = useState<any>();
  const [tray2, setTray2] = useState<any>();
  const [tray3, setTray3] = useState<any>();
  const [tray4, setTray4] = useState<any>();
  const [selectedData, setSelectedData] = useState<any>(null);

  const handleUpdateFood = async (id: number, title: string) => {
    setUpdateFoodModal(true);
    setSelectedTray({ id, title });
    const machineID = selectedMachine?.machineID;

    const res = await TrayDetails(machineID, id);

    const data = res?.data?.[0];

    setSelectedData(data);

    // load restaurant list
    const restaurantRes = await getResturantMapping(2);
    setResturant(restaurantRes.Data);

    // load food list
    const foodRes = await getFoodResturantMapping(
      data.restaurantID,
      data.foodSessionID
    );

    setFood(foodRes.Data);

    // keep addFoodTray synchronized
    setAddfoodTray([{
      ResturantId: data.restaurantID,
      SessionID: data.foodSessionID,
      SelectedFoodID: 0,
      foodResturantID: data.foodResturantID,
    }]);
  };

  useEffect(() => {
    fetchSession();
    LoadTray();
  }, []);

  const fetchSession = async () => {
    try {
      const res = await getSessionMapping();
      setSelectSession(res.Data);
    } catch (error) {
    }
  };

  const fetchResturant = async () => {

    try {
      const res = await getResturantMapping(2);
      setResturant(res.Data);
    } catch (error) {
      console.log("Error:", error);
    }
  };

  const fetchFoodByResturant = async (restaurantID: number, SessionID: number) => {
    try {
      const res = await getFoodResturantMapping(restaurantID, SessionID);
      setFood(res.Data);
    } catch (error) {
      console.log("Error:", error);
    }
  };
  const LoadTray = async () => {
  const machineID = selectedMachine?.machineID;

  if (!machineID) return;

  try {
    const res1 = await TrayDetails(machineID, 1);
    setTray1(res1.data?.[0] ?? null);
  } catch (error: any) {
    if (error.response?.status === 404) {
      setTray1(null);
    }
  }

  try {
    const res2 = await TrayDetails(machineID, 2);
    setTray2(res2.data?.[0] ?? null);
  } catch (error: any) {
    if (error.response?.status === 404) {
      setTray2(null);
    }
  }

  try {
    const res3 = await TrayDetails(machineID, 3);
    setTray3(res3.data?.[0] ?? null);
  } catch (error: any) {
    if (error.response?.status === 404) {
      setTray3(null);
    }
  }

  try {
    const res4 = await TrayDetails(machineID, 4);
    setTray4(res4.data?.[0] ?? null);
  } catch (error: any) {
    if (error.response?.status === 404) {
      setTray4(null);
    }
  }
};

  const LoadFoodByTray = async () => {
    if (
      !selectedMachine?.machineID ||
      !selectedTray?.id ||
      !addfoodTray[0]?.ResturantId
    ) {
      console.log("Missing required data");
      return;
    }
    try {
      const res = await LoadFood(selectedMachine?.machineID, selectedTray?.id, addfoodTray[0]?.foodResturantID, count);
      if (res.returnCode == 0) {
        handlecancel();
        Toast.show({
          type: "success",
          text1: "Success",
          text2: res?.message,
        });
      }
      else {
        handlecancel();
        Toast.show({
          type: "error",
          text1: "Error",
          text2: res?.message,
        });
      }
    } catch (error) {
      handlecancel();
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Something went wrong",
      });
    }
    LoadTray();
  };
  const handleChangeSession = (item: any) => {
    setSelectedData((prev: any) => ({
      ...prev,
      foodSessionID: item.foodSessionID,
    }));

    fetchResturant();

    setAddfoodTray(prev =>
      prev.map(data => ({
        ...data,
        SessionID: item.foodSessionID,
      })),
    );
  };


  const handleChangeResturant = (item: any) => {
    setSelectedData((prev: any) => ({
      ...prev,
      restaurantID: item.restaurantID,
    }));

    setAddfoodTray(prev =>
      prev.map(data => ({
        ...data,
        ResturantId: item.restaurantID,
      })),
    );

    fetchFoodByResturant(item.restaurantID, selectedData?.foodSessionID);
  };

  const handleChangeFood = (item: any) => {
    setSelectedData((prev: any) => ({
      ...prev,
      foodResturantID: item.foodResturantID,
    }));

    setAddfoodTray(prev =>
      prev.map(data => ({
        ...data,
        foodResturantID: item.foodResturantID,
      })),
    );
  };
  const selectedMachine = useSelector(
    (state: RootState) => state.machine.selectedMachine
  );


  const clearAllTrey = async () => {
    try {
      const machineID = selectedMachine?.machineID;
      if (machineID === undefined) {
        return;
      }
      const res = await clearTrey(machineID);
      if (res?.returnCode == 0) {
        await LoadTray();
      }
    } catch (error) {
      console.log("Error:", error);
    }
  }


  const addcount = () => {
    if(selectedData?.stock == 25){
 Toast.show({
        type: "error",
        text1: "Alert",
        text2: "Maximum Count Reached",
      });
      return;
    }
    else {
    setCount(prev => Math.min(prev + 1, 25));
    }
  };

  const decreasecount = () => {
    setCount(prev => Math.max(prev - 1, 0));
  };

  const handlecancel = () => {
    setUpdateFoodModal(false);
    setCount(0);

    setAddfoodTray([
      {
        ResturantId: 0,
        SessionID: 0,
        SelectedFoodID: 0,
        foodResturantID: 0,
      },
    ]);

    setSelectedData(null);

    setResturant([]);
    setFood([]);

    LoadTray();
  };

  const onScan = (event: any) => {
    const scannedCode = event.nativeEvent.codeStringValue;

    if (selectedMachine?.machineCode === scannedCode) {
      LoadTray();
      Alert.alert("Success", "Machine Verified");
      setVerify(true);
      setShowScanner(false);
    } else {
      Alert.alert(
        "Verification Failed",
        "Scanned QR does not belong to this machine"
      );
      setShowScanner(false);
    }
  };


  /* -------------------------------------------------------------------------- */
  return (
    <>
      {
        verify == false ?
          <View style={styles.verifyContainer}>
            <Image
              source={require('../../assets/images/qr_reader.png')} // Your QR image
              style={styles.scanImage}
            />

            <Text style={styles.verifyTitle}>
              Verify Your Machine
            </Text>

            <Text style={styles.verifyDesc}>
              Scan the QR code attached to the vending machine before loading food.
            </Text>

            {!showScanner ? (
              <TouchableOpacity
                style={styles.scanButton}
                onPress={() => setShowScanner(true)}>
                <Text style={styles.scanButtonText}>
                  Scan Your Machine
                </Text>
              </TouchableOpacity>
            ) : (
              <Camera
                style={styles.camera}
                scanBarcode={true}
                onReadCode={onScan}
                showFrame
                laserColor="red"
                frameColor="white"
              />
            )}
          </View>
          :

          <View style={styles.container}>
            <StatusBar
              backgroundColor={
                showUpdateFoodModal ? 'rgba(0, 0, 0, 0.5)' : Colors.white
              }
            />

            <View style={styles.textcolumn}>
              <Text style={styles.textcolumntag}>{selectedMachine?.machineName}</Text>
            </View>

            <View style={styles.foodGrid}>
              <FoodCard handleUpdateFood={() => handleUpdateFood(1, 'Tray 1')} data={tray1} />
              <FoodCard handleUpdateFood={() => handleUpdateFood(2, 'Tray 2')} data={tray2} />
              <FoodCard handleUpdateFood={() => handleUpdateFood(3, 'Tray 3')} data={tray3} />
              <FoodCard handleUpdateFood={() => handleUpdateFood(4, 'Tray 4')} data={tray4} />
            </View>

            <SizedBox height={20} />

            <TouchableOpacity style={[styles.clearTray, { opacity: 0.5 }]} onPress={clearAllTrey}>
              <Text style={styles.clearTrayText}>Clear all Tray</Text>
            </TouchableOpacity>

            <Modal
              animationType="slide"
              transparent={true}
              visible={showUpdateFoodModal}
            >
              <View style={styles.modalContainer}>
                <View style={styles.modalContent}>
                  <Text style={styles.modalTitle}>{selectedTray?.title}</Text>
                  <View style={styles.LoadContainer}>
                    <View style={styles.loadView}>
                      <Text style={styles.loadText}>Load : {count}</Text>
                    </View>
                    <SizedBox width={30} />
                    <View style={styles.loadView}>
                      {selectedData?.stock ?
                        <Text style={styles.loadText}>Stock : {selectedData?.stock}</Text>
                        :
                        <Text style={styles.loadText}>Stock : 0</Text>
                      }
                    </View>
                  </View>
                  <Dropdown
                    style={styles.modalDDContainer}
                    selectedTextStyle={styles.dDText}
                    inputSearchStyle={styles.inputSearchStyle}
                    data={selectsession}
                    maxHeight={300}
                    labelField="foodSessionName"
                    valueField="foodSessionID"
                    placeholder="Select Session"
                    onChange={handleChangeSession}
                    value={selectedData?.foodSessionID}
                    placeholderStyle={styles.placeholderStyle}
                    itemTextStyle={styles.itemTextStyle}
                    containerStyle={styles.dropdownContainer}
                  />
                  <Dropdown
                    style={styles.modalDDContainer}
                    selectedTextStyle={styles.dDText}
                    inputSearchStyle={styles.inputSearchStyle}
                    data={resturant}
                    maxHeight={300}
                    labelField="restaurantName"
                    valueField="restaurantID"
                    placeholder="Select Resturant"
                    onChange={handleChangeResturant}
                    value={selectedData?.restaurantID}
                    placeholderStyle={styles.placeholderStyle}
                    itemTextStyle={styles.itemTextStyle}
                    containerStyle={styles.dropdownContainer}
                  />
                  <Dropdown
                    style={styles.modalDDContainer}
                    selectedTextStyle={styles.dDText}
                    inputSearchStyle={styles.inputSearchStyle}
                    data={food}
                    maxHeight={300}
                    labelField="foodName"
                    valueField="foodResturantID"
                    placeholder="Select Food"
                    onChange={handleChangeFood}
                    value={selectedData?.foodResturantID}
                    placeholderStyle={styles.placeholderStyle}
                    itemTextStyle={styles.itemTextStyle}
                    containerStyle={styles.dropdownContainer}
                  />
                  <View style={styles.countContainer}>
                    <AppButton onPress={() => decreasecount()} textColor={Colors.white} buttonColor={Colors.countButtonColor} height={80} width={80} buttonText={'-'} />
                    <SizedBox width={15} />
                    <View style={styles.count}>
                      <Text style={styles.countText}>{count}</Text>
                    </View>
                    <SizedBox width={15} />
                    <AppButton onPress={() => addcount()} textColor={Colors.white} buttonColor={Colors.countButtonColor} height={80} width={80} buttonText={'+'} />
                  </View>

                  <View style={styles.buttonGroup}>
                    <AppButton onPress={() => handlecancel()} textColor={Colors.white} buttonColor={Colors.rejectedColor} width={WIN_WIDTH * .36} buttonText="Cancel" />
                    <View style={{ flex: 1 }} />
                    <AppButton onPress={() => LoadFoodByTray()} width={WIN_WIDTH * .36} buttonText="Add" />
                  </View>
                </View>
              </View>
            </Modal>
          </View>
      }
    </>
  );
};

export default UpdateFood;


type FoodCardProps = {
  data: {
    id: number;
    foodName: string;
    imageUrl: string;
  };
  handleUpdateFood: (id: number, foodName: string) => void;
};

const FoodCard = (props: FoodCardProps) => {
  let { data, handleUpdateFood } = props;
  const BASE_URL = 'http://139.59.0.133';

  const fullImageUrl = `${BASE_URL}${data?.imageUrl}`;
  return (
    <View style={styles.foodIconContainer}>
      <TouchableOpacity
        onPress={() => handleUpdateFood(data?.id, data?.foodName)}
        style={[styles.foodIconWrap]}>
        {data?.imageUrl ? (
          <Image
            source={{ uri: fullImageUrl }}
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 10,
              resizeMode: "cover"

            }}
          />
        ) : (
          <Image
            source={AddIcon}
            style={styles.addIcon}
          />
        )}
        <Text style={styles.trayTitle}>
          {data?.foodName?.trim() ? data.foodName : 'ADD'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: WIN_HEIGHT,
    backgroundColor: Colors.white,
    alignItems: 'center',
  },
  verifyContainer: {
    flex: 1,
    backgroundColor: '#F7F9FC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 25,
  },

  scanImage: {
    width: 180,
    height: 180,
    resizeMode: 'contain',
    marginBottom: 25,
  },

  verifyTitle: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: Colors.primaryColor,
    marginBottom: 10,
  },

  verifyDesc: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },

  scanButton: {
    width: WIN_WIDTH * 0.75,
    height: 60,
    backgroundColor: Colors.primaryColor,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },

  scanButtonText: {
    color: '#FFF',
    fontSize: 20,
    fontFamily: 'Inter-Bold',
  },

  camera: {
    width: WIN_WIDTH - 40,
    height: 420,
    borderRadius: 16,
    overflow: 'hidden',
  },
  foodGrid: {
    justifyContent: 'center',
    // alignItems:'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: WIN_WIDTH - 20,
    marginTop: 20,
  },
  foodIconContainer: {
    width: WIN_WIDTH * 0.465,
    height: WIN_WIDTH * 0.5,
    padding: 10,
  },
  selectedTextStyle: {
    fontSize: 16,
    color: '#000'
  },
  inputSearchStyle: {
    height: 40,
    fontSize: 16,
    color: '#000'
  },
  dropdown: {
    width: WIN_WIDTH * 0.9,
    height: 50,
    borderColor: '#4A90E2',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    elevation: 3,
  },
  placeholderStyle: {
    color: '#999',
    fontSize: 16,
  },

  itemTextStyle: {
    color: '#000', // Dropdown item text color
    fontSize: 16,
  },

  dropdownContainer: {
    backgroundColor: '#FFF', // Dropdown background
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  textcolumn: {
    width: WIN_WIDTH * 0.85,
    height: 60,
    borderWidth: 1,
    borderRadius: 60,
    paddingHorizontal: 25,
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 10,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  textcolumntag: {
    fontSize: 20,
    fontWeight: '400',
    color: Colors.black
  },
  foodIconWrap: {
    height: '100%',
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#00000010',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIcon: {
    resizeMode: 'contain',
    height: 60,
    position: 'absolute',
  },
  trayTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: Colors.black,
    marginTop: 10,
    position: 'absolute',
    bottom: 15,
  },
  dummytrayTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#808080',
    marginTop: 10,
    position: 'absolute',
    bottom: 15,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: 'white',
    padding: 20,
    width: WIN_WIDTH - 40,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: Colors.text20,
  },
  LoadContainer: {
    flexDirection: 'row',
    height: 70,
    marginTop: 20,
  },
  loadView: {
    flex: 1,
    borderRadius: 6,
    backgroundColor: Colors.lightGrey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadText: {
    fontSize: 22,
    color: Colors.text40,
    fontFamily: 'Inter-SemiBold',
  },
  modalDDContainer: {
    backgroundColor: '#EDEDED40',
    borderWidth: 1,
    borderRadius: 6,
    borderColor: '#20202020',
    flexDirection: 'row',
    height: 60,
    width: WIN_WIDTH - 80,
    marginTop: 20,
    alignItems: 'center',
    paddingHorizontal: 20,
    color: "#000"
  },
  dDText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text20,
  },
  dDArrow: {
    resizeMode: 'contain',
    height: 20,
    width: 20,
    position: 'absolute',
    right: 20,
  },
  countContainer: {
    flexDirection: 'row',
    height: 80,
    marginTop: 30,
  },
  count: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1, borderRadius: 8,
    borderColor: '#00525A40',
    backgroundColor: '#F7FFFA'
  },
  countText: {
    fontFamily: 'Inter-Bold',
    fontSize: 30,
    color: '#2B2B2B'
  },
  buttonGroup: {
    marginTop: 30,
    flexDirection: 'row',
  },
  clearTray: {
    width: 150,
    height: 50,
    borderWidth: 1,
    borderColor: Colors.rejectedColor,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearTrayText: {
    color: Colors.rejectedColor,
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
  },
});
