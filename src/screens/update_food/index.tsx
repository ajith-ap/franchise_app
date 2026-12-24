
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import React, { useEffect, useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../types';
import { WIN_WIDTH } from '../../utils/constant';
import { Colors } from '../../assets/colors';
import { AddIcon, WarningIcon } from '../../assets/images';
import SizedBox from '../../components/SizedBox';
import AppButton from '../../components/AppButton';
import { Dropdown } from 'react-native-element-dropdown';

import {
  getFoodResturantMapping,
  getResturantMapping,
  getSessionMapping,
  clearTrey,
  LoadFood,
  getMachineTrays,
  correctTrayFood,
  MachineTray,
  TrayFood,
  getCurrentSession,
  saveMachineSession,
  setTrayStopOrder,
  startMachineSession,
  stopMachineSession,
} from '../../api/userService';
import apiClient, { getErrorMessage, isSuccess } from '../../api/apiClient';

import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import Toast from "react-native-toast-message";
import VerifyMachine from '../../components/VerifyMachine';
import { AppAppBar } from '../../components/AppAppBar';
import { signInEndsSoon } from '../../utils/session';

const TRAY_IDS = [1, 2, 3, 4];
// The most boxes one Add can load. There is no limit on the total stock.
const MAX_ADD_AT_ONCE = 25;
// The tray card's stock bar is full at this stock
const STOCK_BAR_FULL = 25;

// A loaded tray: its food, and whether customers can order from it
type Tray = TrayFood & {
  freeStock: number;
  available: boolean;
  unavailableCode: string | null;
  unavailableReason: string | null;
};

type Food = {
  foodRestaurantID: number;
  foodName: string;
  costPerBox?: number;
};

// Customers can't order from a closed machine: every tray then says why
type MachineState = { closed: boolean; reason: string | null };

const toTray = (row?: MachineTray): Tray | null =>
  row?.food
    ? {
        ...row.food,
        foodRestaurantID: row.food.foodRestaurantID ?? row.food.foodResturantID ?? 0,
        freeStock: row.freeStock,
        available: row.available,
        unavailableCode: row.unavailableCode,
        unavailableReason: row.unavailableReason,
      }
    : null;

// The reason for a correction is required, at most 255 characters
const REASON_MAX = 255;

type Session = { foodSessionID: number; foodSessionName: string };

// verify: scan the machine's QR code
// choose: pick Update Existing Session or Start New Session
// selectSession: choose the session for a new start
// trays: load food into the trays
type Phase = 'verify' | 'choose' | 'selectSession' | 'trays';
type Choice = 'existing' | 'new';
// Tray popup actions that ask before they run
type ConfirmAction = 'disable' | 'enable';

const EMPTY_TRAYS: (Tray | null)[] = [null, null, null, null];


const UpdateFood = () => {

  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();

  const selectedMachine = useSelector(
    (state: RootState) => state.machine.selectedMachine
  );
  const machineID = selectedMachine?.machineID;

  // Opened from Home's View Food card: trays only, no QR scan, no changes
  const viewOnly = useRoute().name === 'ViewFood';

  const [phase, setPhase] = useState<Phase>(viewOnly ? 'trays' : 'verify');

  const [choice, setChoice] = useState<Choice>('existing');
  const [choiceError, setChoiceError] = useState('');
  const [showConfirmNew, setShowConfirmNew] = useState(false);
  const [busy, setBusy] = useState(false);

  const [sessions, setSessions] = useState<Session[]>([]);
  // The session picked on the session screen, before it is started
  const [pendingSessionID, setPendingSessionID] = useState<number | null>(null);
  // Why the session screen's Proceed failed
  const [sessionError, setSessionError] = useState('');
  // The session the trays are being loaded for
  const [sessionID, setSessionID] = useState<number | null>(null);
  // Whether orders are stopped for the machine; null when unknown
  const [ordersStopped, setOrdersStopped] = useState<boolean | null>(null);
  // Name from GetCurrentSession, for a session missing from the list
  const [savedSessionName, setSavedSessionName] = useState<string | null>(null);

  const [trays, setTrays] = useState<(Tray | null)[]>(EMPTY_TRAYS);
  const [machineState, setMachineState] = useState<MachineState | null>(null);
  const [traysLoading, setTraysLoading] = useState(false);
  const [restaurants, setRestaurants] = useState<any[]>([]);
  // Food lists for the current session, by restaurant
  const [foodsByRestaurant, setFoodsByRestaurant] = useState<Record<number, Food[]>>({});

  // Tray popup
  const [editTrayID, setEditTrayID] = useState<number | null>(null);
  const [editRestaurantID, setEditRestaurantID] = useState<number | null>(null);
  const [editFoodID, setEditFoodID] = useState<number | null>(null);
  // The change to the stock: positive adds boxes, negative removes them
  const [count, setCount] = useState(0);
  const [popupError, setPopupError] = useState('');
  // Information that isn't an error, such as an action not available yet
  const [popupNotice, setPopupNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [trayEnabled, setTrayEnabled] = useState(true);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  // A stop/resume or clear call is running
  const [trayBusy, setTrayBusy] = useState(false);
  // Correct Food: the tray holds a different food from the one recorded
  const [correctOpen, setCorrectOpen] = useState(false);
  const [correctReason, setCorrectReason] = useState('');
  const [correctError, setCorrectError] = useState('');
  const [correcting, setCorrecting] = useState(false);

  const editTray = editTrayID ? trays[editTrayID - 1] : null;
  const editStock = editTray?.stock ?? 0;
  // Boxes held by unpaid orders can't be taken out
  const editFree = Math.min(editTray?.freeStock ?? editStock, editStock);
  // A food other than the tray's is picked: that is a correction, not a load
  const foodDiffers =
    !!editTray && editFoodID !== null && editFoodID !== editTray.foodRestaurantID;

  // --------------------------------------------------
  // LOADING DATA
  // --------------------------------------------------

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const res = await getSessionMapping();
        setSessions(res.Data ?? []);
      } catch (error) {
        console.log("Session error:", error);
      }
    };

    fetchSessions();
  }, []);

  // View Food shows the trays of the current session straight away
  useEffect(() => {
    if (!viewOnly || !machineID) return;

    const loadForView = async () => {
      setTraysLoading(true);
      try {
        const [session, loaded] = await Promise.all([
          // The trays can still be shown if this fails
          getCurrentSession(machineID).catch(error => {
            console.log('Current session error:', error);
            return null;
          }),
          fetchAllTrays(),
        ]);
        rememberSession(session);

        // Machines loaded before sessions were saved: use the trays' session
        const currentID =
          session?.foodSessionID ??
          loaded.find(tray => tray?.foodSessionID)?.foodSessionID;

        if (currentID) {
          setSessionID(currentID);
          await loadTrays(currentID, true, loaded);
        } else {
          setTrays(loaded);
        }
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "Error",
          text2: getErrorMessage(error, "Unable to load the trays"),
        });
      } finally {
        setTraysLoading(false);
      }
    };

    loadForView();
    // Runs once, when the screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rememberSession = (
    session: { stopSession: boolean; foodSessionName: string | null } | null
  ) => {
    setOrdersStopped(session ? session.stopSession : null);
    setSavedSessionName(session?.foodSessionName ?? null);
  };

  // All 4 trays in one call; an empty tray is null
  const fetchAllTrays = async (): Promise<(Tray | null)[]> => {
    if (!machineID) return EMPTY_TRAYS;
    const rows = await getMachineTrays(machineID);
    const closedRow = rows.find(row => row.unavailableCode === 'MachineClosed');
    setMachineState({
      closed: !!closedRow,
      reason: closedRow?.unavailableReason ?? null,
    });
    return TRAY_IDS.map(trayID => toTray(rows.find(row => row.trayID === trayID)));
  };

  const loadFoods = async (
    restaurantID: number,
    forSession: number,
    cache: Record<number, Food[]> = foodsByRestaurant
  ) => {
    if (cache[restaurantID]) {
      return cache[restaurantID];
    }
    const res = await getFoodResturantMapping(restaurantID, forSession);
    // Older responses carry only the misspelled foodResturantID
    const foods: Food[] = (res.Data ?? []).map((food: any) => ({
      ...food,
      foodRestaurantID: food.foodRestaurantID ?? food.foodResturantID,
    }));
    setFoodsByRestaurant(prev => ({ ...prev, [restaurantID]: foods }));
    return foods;
  };

  // `fresh` drops lists cached for another session; `known` is a tray
  // list fetched a moment ago, so it isn't fetched again
  const loadTrays = async (
    forSession: number,
    fresh = false,
    known?: (Tray | null)[],
  ) => {
    if (!machineID) return;

    setTraysLoading(true);
    try {
      const [loaded, restaurantRes] = await Promise.all([
        known ? Promise.resolve(known) : fetchAllTrays(),
        restaurants.length
          ? Promise.resolve({ Data: restaurants })
          : getResturantMapping(machineID),
      ]);
      // An inactive restaurant's food can't be loaded, so it isn't offered
      setRestaurants(
        (restaurantRes.Data ?? []).filter(
          (restaurant: any) =>
            restaurant.restaurantStatus !== 'I' &&
            restaurant.isActive !== false &&
            restaurant.isActiveForFranchisee !== false
        )
      );
      setTrays(loaded);

      // The food lists give the box cost of what is already loaded
      const cache = fresh ? {} : foodsByRestaurant;
      const restaurantIDs = [
        ...new Set(
          loaded
            .filter((tray): tray is Tray => tray !== null)
            .map(tray => tray.restaurantID)
        ),
      ];
      await Promise.all(
        restaurantIDs.map(id =>
          loadFoods(id, forSession, cache).catch(error =>
            console.log("Food list error:", error)
          )
        )
      );
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: getErrorMessage(error, "Unable to load the trays"),
      });
    } finally {
      setTraysLoading(false);
    }
  };

  // --------------------------------------------------
  // QR SCANNER
  // --------------------------------------------------

  // After the QR code on the machine is scanned
  const handleVerified = () => {
    setChoice('existing');
    setChoiceError('');
    setPhase('choose');
  };

  // --------------------------------------------------
  // SESSION CHOICE
  // --------------------------------------------------

  const continueWithChoice = async () => {
    if (choice === 'new') {
      setShowConfirmNew(true);
      return;
    }

    if (busy || !machineID) return;
    setBusy(true);
    setChoiceError('');

    try {
      const [session, loaded] = await Promise.all([
        getCurrentSession(machineID),
        fetchAllTrays(),
      ]);
      let currentID = session?.foodSessionID;

      if (currentID) {
        rememberSession(session);
      } else {
        // Machines loaded before sessions were saved have no session
        // record: save the session the loaded food belongs to
        const fromTrays = loaded.find(tray => tray?.foodSessionID)?.foodSessionID;

        if (!fromTrays) {
          setChoiceError('No session has been started on this machine yet. Please start a new session.');
          return;
        }

        const saved = await saveMachineSession(machineID, fromTrays);
        if (!isSuccess(saved)) {
          setChoiceError(saved?.message || 'Unable to save the session');
          return;
        }
        currentID = fromTrays;
        // Saving stops orders until Start Session
        rememberSession({ stopSession: true, foodSessionName: null });
      }

      setSessionID(currentID);
      setPhase('trays');
      loadTrays(currentID, true, loaded);
    } catch (error) {
      setChoiceError(getErrorMessage(error, 'Unable to load the trays'));
    } finally {
      setBusy(false);
    }
  };

  const confirmNewSession = () => {
    setShowConfirmNew(false);
    setPendingSessionID(null);
    setSessionError('');
    setPhase('selectSession');
  };

  // The previous session is cleared only here, once a session is picked,
  // so backing out of the session screen changes nothing.
  // Reset moves the old food to history, so it must succeed before the new
  // session is saved: otherwise the old food could be overwritten through
  // Update Existing Session without ever reaching history.
  const startNewSession = async () => {
    if (busy) return;
    // Four calls follow: don't let the sign-in end half way
    if (signInEndsSoon()) return;

    if (!machineID) {
      setSessionError('No machine is selected. Go back to Home and select a machine.');
      return;
    }
    if (!pendingSessionID) {
      setSessionError('Please select a session.');
      return;
    }
    if (!sessions.some(session => session.foodSessionID === pendingSessionID)) {
      setSessionError('This session is no longer available. Please select another.');
      return;
    }

    setBusy(true);
    setSessionError('');
    // Names the step in the error message if a call throws
    let step = 'stop the current session';

    try {
      // 1. Stop orders, so nothing is sold while the trays are cleared.
      // On a new machine there is nothing to stop, and the API says 200.
      const stopped = await stopMachineSession(machineID);
      if (!isSuccess(stopped)) {
        setSessionError(stopped?.message || 'Unable to stop the current session.');
        return;
      }

      // 2. Move the old food to history and empty the trays
      step = 'clear the previous session';
      const reset = await clearTrey(machineID);
      if (!isSuccess(reset)) {
        setSessionError(reset?.message || 'Unable to clear the previous session.');
        return;
      }

      // 3. Save the new session. Orders stay stopped until Start Session.
      step = 'save the session';
      const saved = await saveMachineSession(machineID, pendingSessionID);
      if (!isSuccess(saved)) {
        setSessionError(saved?.message || 'Unable to save the session.');
        return;
      }

      // 4. Read the session back: the tray screen shows what was saved
      step = 'load the saved session';
      const current = await getCurrentSession(machineID);
      if (!current || current.foodSessionID !== pendingSessionID) {
        setSessionError('The session was not saved. Please try again.');
        return;
      }

      rememberSession(current);
      setFoodsByRestaurant({});
      setTrays(EMPTY_TRAYS);
      setSessionID(current.foodSessionID);
      setPhase('trays');
      loadTrays(current.foodSessionID, true);
    } catch (error) {
      setSessionError(getErrorMessage(error, `Unable to ${step}.`));
    } finally {
      setBusy(false);
    }
  };

  // Hardware back from the session screen returns to the choice
  useEffect(() => {
    const onBack = () => {
      if (phase === 'selectSession') {
        setPhase('choose');
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => subscription.remove();
  }, [phase]);

  // --------------------------------------------------
  // TRAY POPUP
  // --------------------------------------------------

  const openTray = (trayID: number) => {
    const tray = trays[trayID - 1];

    setEditTrayID(trayID);
    setEditRestaurantID(tray?.restaurantID ?? null);
    setEditFoodID(tray?.foodRestaurantID ?? null);
    setCount(0);
    setPopupError('');
    setCorrectOpen(false);
    // Food already in the tray stays on sale, but can't be topped up
    setPopupNotice(
      tray && restaurants.length && !restaurants.some(r => r.restaurantID === tray.restaurantID)
        ? "This tray's restaurant is inactive: its food can't be topped up."
        : ''
    );
    setTrayEnabled(!tray?.stopOrder);
    setConfirmAction(null);

    if (tray?.restaurantID && sessionID) {
      loadFoods(tray.restaurantID, sessionID).catch(error =>
        setPopupError(getErrorMessage(error, 'Unable to load the food list'))
      );
    }
  };

  const closeTray = () => {
    if (trayBusy || correcting) return;
    setEditTrayID(null);
  };

  const handleChangeResturant = async (item: any) => {
    setEditRestaurantID(item.restaurantID);
    // A food belongs to one restaurant, so it must be chosen again
    setEditFoodID(null);
    setCount(0);
    setPopupError('');

    if (!sessionID) return;
    try {
      await loadFoods(item.restaurantID, sessionID);
    } catch (error) {
      setPopupError(getErrorMessage(error, 'Unable to load the food list'));
    }
  };

  const handleChangeFood = (item: Food) => {
    setEditFoodID(item.foodRestaurantID);
    setPopupError('');
    // A correction keeps the tray's quantity
    if (editTray && item.foodRestaurantID !== editTray.foodRestaurantID) {
      setCount(0);
    }
  };

  // --------------------------------------------------
  // CORRECT FOOD
  // --------------------------------------------------

  const openCorrect = () => {
    setCorrectReason('');
    setCorrectError('');
    setCorrectOpen(true);
  };

  // The recorded food is changed; quantities and sales stay as they are
  const correctFood = async () => {
    if (correcting || !machineID || !editTrayID || !editFoodID) return;
    const reason = correctReason.trim();
    if (!reason) {
      setCorrectError('Please give the reason for the correction');
      return;
    }

    setCorrecting(true);
    setCorrectError('');
    try {
      const res = await correctTrayFood(machineID, editTrayID, editFoodID, reason);
      if (!isSuccess(res)) {
        setCorrectError(res?.message || 'Unable to correct the food');
        return;
      }
      setCorrectOpen(false);
      setEditTrayID(null);
      Toast.show({
        type: 'success',
        text1: 'Food Corrected',
        text2: `Tray ${editTrayID} now shows the right food`,
      });
      if (sessionID) {
        loadTrays(sessionID);
      }
    } catch (error) {
      setCorrectError(getErrorMessage(error, 'Unable to correct the food'));
    } finally {
      setCorrecting(false);
    }
  };


  // Clear resets the popup's choices: restaurant, food and quantity.
  // Nothing is sent, so the tray and its stock stay as they are.
  const clearTray = () => {
    setEditRestaurantID(null);
    setEditFoodID(null);
    setCount(0);
    setPopupError('');
    setPopupNotice('');
  };

  // Both directions ask first: disabling stops orders, enabling resumes them
  const handleToggleTray = (enabled: boolean) => {
    setPopupError('');
    setPopupNotice('');
    setConfirmAction(enabled ? 'enable' : 'disable');
  };

  // Called from the confirmation's OK. On success both the confirmation and
  // the tray popup close; on failure the tray popup shows the error.
  const updateStopOrder = async (stopOrder: boolean) => {
    if (trayBusy || !machineID || !editTrayID) return;
    const trayID = editTrayID;
    setTrayBusy(true);

    try {
      const res = await setTrayStopOrder(machineID, trayID, stopOrder);

      if (!isSuccess(res)) {
        setConfirmAction(null);
        setPopupError(res?.message || 'Unable to change the tray');
        return;
      }

      setTrayEnabled(!stopOrder);
      setTrays(prev =>
        prev.map((tray, i) => (i === trayID - 1 && tray ? { ...tray, stopOrder } : tray))
      );
      setConfirmAction(null);
      setEditTrayID(null);
      Toast.show({
        type: "success",
        text1: stopOrder ? "Tray Disabled" : "Tray Active",
        text2: stopOrder
          ? `Orders are stopped for Tray ${trayID}`
          : `Orders are open for Tray ${trayID}`,
      });
    } catch (error) {
      setConfirmAction(null);
      setPopupError(getErrorMessage(error, 'Unable to change the tray'));
    } finally {
      setTrayBusy(false);
    }
  };

  const runConfirmAction = () => {
    if (confirmAction) {
      updateStopOrder(confirmAction === 'disable');
    }
  };

  const addcount = () => {
    if (count + 1 > MAX_ADD_AT_ONCE) {
      setPopupError(`You can add at most ${MAX_ADD_AT_ONCE} boxes at a time`);
      return;
    }
    setPopupError('');
    setCount(prev => prev + 1);
  };

  // Below the current stock means removing boxes. The API doesn't check
  // the lower limit, so the app keeps it: only free boxes can be removed.
  const decreasecount = () => {
    if (count - 1 < -editFree) {
      setPopupError(
        editStock + count === 0
          ? 'The stock is already 0'
          : editFree === 0
          ? 'All boxes are held by unpaid orders, so none can be removed now'
          : `Only ${editFree} of ${editStock} boxes are free to remove. The rest are held by unpaid orders.`,
      );
      return;
    }
    setPopupError('');
    setCount(prev => prev - 1);
  };

  const saveTray = async () => {
    if (saving || !machineID || !editTrayID) return;
    if (foodDiffers) {
      openCorrect();
      return;
    }

    if (count === 0) {
      setPopupError('Use + or - to change the stock');
      return;
    }
    // if (count < 0) {
    //   notAvailableYet('Removing boxes');
    //   return;
    // }
    if (!editFoodID) {
      setPopupError('Please select a restaurant and food');
      return;
    }

    setSaving(true);
    setPopupError('');
    setPopupNotice('');

    try {
      const res = await LoadFood(machineID, editTrayID, editFoodID, count);

      if (isSuccess(res)) {
        closeTray();
        Toast.show({
          type: "success",
          text1: "Success",
          text2: res?.message,
        });
        if (sessionID) {
          loadTrays(sessionID);
        }
      } else {
        setPopupError(res?.message || 'Unable to load the food');
      }
    } catch (error) {
      setPopupError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  // Each tray is saved by its popup's Add button; this opens orders for
  // the session (saving a session stops them) and returns to Home
  const saveChanges = async () => {
    if (busy) return;
    if (signInEndsSoon()) return;

    const showError = (message: string) =>
      Toast.show({ type: "error", text1: "Error", text2: message });

    if (!machineID) {
      showError('No machine is selected');
      return;
    }
    if (!sessionID) {
      showError('No session is saved for this machine');
      return;
    }
    if (traysLoading) {
      showError('Please wait until the trays have loaded');
      return;
    }
    if (!trays.some(tray => tray !== null && (tray.stock ?? 0) > 0)) {
      showError('Load food into at least one tray before saving');
      return;
    }

    setBusy(true);
    let step = 'start the session';

    try {
      const res = await startMachineSession(machineID);
      if (!isSuccess(res)) {
        showError(res?.message || 'Unable to start the session');
        return;
      }

      // Read the session back to be sure orders are open
      step = 'check the session';
      const current = await getCurrentSession(machineID);
      if (!current || current.foodSessionID !== sessionID || current.stopSession) {
        if (current) {
          rememberSession(current);
        }
        showError('The session was not started. Please try again.');
        return;
      }

      rememberSession(current);
      Toast.show({
        type: "success",
        text1: "Changes Saved",
        text2: `${current.foodSessionName ?? 'The session'} is started and orders are open`,
      });
      navigation.navigate('Home');
    } catch (error) {
      showError(getErrorMessage(error, `Unable to ${step}`));
    } finally {
      setBusy(false);
    }
  };

  // --------------------------------------------------
  // DISPLAY HELPERS
  // --------------------------------------------------

  const restaurantName = (tray: Tray) =>
    tray.restaurantName ??
    restaurants.find(r => r.restaurantID === tray.restaurantID)?.restaurantName;

  const boxCost = (tray: Tray) =>
    tray.costPerBox ??
    foodsByRestaurant[tray.restaurantID]?.find(
      food => food.foodRestaurantID === tray.foodRestaurantID
    )?.costPerBox;

  // Food images are public files on the API server: no token needed.
  // imageUrl is normally a path such as /images/1/idli.jpg
  const imageSource = (imageUrl: string) => {
    if (/^https?:\/\//i.test(imageUrl)) {
      return { uri: imageUrl };
    }
    const path = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
    // Spaces and similar characters in file names must be encoded
    const safePath = path.includes('%') ? path : encodeURI(path);
    return { uri: `${apiClient.defaults.baseURL}${safePath}` };
  };

  // Start Session opens orders, so it shows only while they are stopped
  // (always after a new session). View Food changes nothing.
  const showStartSession = !viewOnly && ordersStopped === true;

  const sessionName = (id: number | null) =>
    sessions.find(s => s.foodSessionID === id)?.foodSessionName ??
    savedSessionName ??
    undefined;

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  if (phase === 'verify') {
    return (
      <VerifyMachine
        title="Update Food"
        machineName={selectedMachine?.machineName}
        machineID={selectedMachine?.machineID}
        description="Scan the QR code attached to the vending machine before loading food."
        onVerified={handleVerified}
      />
    );
  }

  if (phase === 'selectSession') {
    return (
      <View style={styles.container}>
      <AppAppBar
        text="Start New Session"
        onBack={() => !busy && setPhase('choose')}
      />
      <ScrollView contentContainerStyle={styles.screenCenter}>
        <View style={styles.formCard}>

          <Text style={styles.formTitle}>Start New Session</Text>
          <Text style={styles.formDesc}>
            Choose the session you are loading food for. The previous session
            is cleared when you press Proceed.
          </Text>

          <Text style={styles.fieldLabel}>Session</Text>
          <Dropdown
            style={[styles.field, pendingSessionID !== null && styles.fieldSelected]}
            selectedTextStyle={styles.dDText}
            data={sessions}
            maxHeight={300}
            labelField="foodSessionName"
            valueField="foodSessionID"
            placeholder="Select Session"
            onChange={(item: Session) => {
              setPendingSessionID(item.foodSessionID);
              setSessionError('');
            }}
            value={pendingSessionID}
            placeholderStyle={styles.placeholderStyle}
            itemTextStyle={styles.itemTextStyle}
            containerStyle={styles.dropdownContainer}
            activeColor={Colors.infoContaienrColor}
          />

          {sessionError !== '' && (
            <Text style={styles.errorText}>{sessionError}</Text>
          )}

          <SizedBox height={28} />

          <AppButton
            onPress={startNewSession}
            disabled={!pendingSessionID}
            loading={busy}
            width="100%"
            textColor={Colors.white}
            buttonText={busy ? 'Please wait...' : 'Proceed'}
          />

          <TouchableOpacity
            onPress={() => setPhase('choose')}
            disabled={busy}
            style={styles.linkButton}
          >
            <Text style={styles.linkText}>Back</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>

      <AppAppBar text={viewOnly ? 'View Food' : 'Update Food'} />
      <StatusBar
        barStyle="dark-content"
        backgroundColor={
          editTrayID || phase === 'choose'
            ? 'rgba(0, 0, 0, 0.5)'
            : Colors.white
        }
      />

      {/* SESSION CHOICE POPUP */}

      <Modal
        animationType="fade"
        transparent={true}
        visible={phase === 'choose' && !showConfirmNew}
        onRequestClose={() => navigation.goBack()}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>

            <View style={styles.successBadge}>
              <Text style={styles.successMark}>✓</Text>
            </View>
            <Text style={styles.modalTitle}>Machine Verified</Text>
            <Text style={styles.modalSubtitle}>What would you like to do?</Text>

            <OptionCard
              title="Update Existing Session"
              description="Keep the food already loaded and update the trays."
              selected={choice === 'existing'}
              onPress={() => {
                setChoice('existing');
                setChoiceError('');
              }}
            />

            <OptionCard
              title="Start New Session"
              description="Clear the previous session and load food for a new one."
              selected={choice === 'new'}
              onPress={() => {
                setChoice('new');
                setChoiceError('');
              }}
            />

            {choiceError !== '' && (
              <Text style={styles.errorText}>{choiceError}</Text>
            )}

            <View style={styles.buttonGroup}>
              <AppButton
                onPress={() => navigation.goBack()}
                textColor={Colors.white}
                buttonColor={Colors.rejectedColor}
                size="medium"
                style={styles.buttonFlex}
                buttonText="Cancel"
              />
              <AppButton
                onPress={continueWithChoice}
                loading={busy}
                textColor={Colors.white}
                size="medium"
                style={styles.buttonFlex}
                buttonText={busy ? 'Please wait...' : 'Continue'}
              />
            </View>

          </View>
        </View>
      </Modal>

      {/* START NEW SESSION CONFIRMATION */}

      <Modal
        animationType="fade"
        transparent={true}
        visible={showConfirmNew}
        onRequestClose={() => setShowConfirmNew(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>

            <View style={styles.warningBadge}>
              <Image source={WarningIcon} style={styles.warningIcon} />
            </View>
            <Text style={styles.modalTitle}>Start New Session?</Text>

            <Text style={styles.confirmText}>
              This action will clear all data from the previous session and
              the vending will be stopped. Do you want to proceed?
            </Text>

            <View style={styles.buttonGroup}>
              <AppButton
                onPress={() => setShowConfirmNew(false)}
                textColor={Colors.text20}
                buttonColor={Colors.lightGrey}
                size="medium"
                style={styles.buttonFlex}
                buttonText="Cancel"
              />
              <AppButton
                onPress={confirmNewSession}
                textColor={Colors.white}
                buttonColor={Colors.rejectedColor}
                size="medium"
                style={styles.buttonFlex}
                buttonText="Proceed"
              />
            </View>

          </View>
        </View>
      </Modal>

      {phase === 'trays' && (
        <>
          <ScrollView contentContainerStyle={styles.traysContent}>

            <View style={styles.headerCard}>
              <Text style={styles.headerLabel}>MACHINE</Text>
              <Text style={styles.headerValue} numberOfLines={2}>
                {selectedMachine?.machineName}
              </Text>

              <View style={styles.headerDivider} />

              <Text style={styles.headerLabel}>SESSION</Text>
              {/* Fixed here: changing the session means starting a new one */}
              <Dropdown
                style={styles.sessionField}
                selectedTextStyle={styles.sessionText}
                data={sessions}
                labelField="foodSessionName"
                valueField="foodSessionID"
                placeholder={
                  sessionName(sessionID) ??
                  (viewOnly && !traysLoading ? 'No active session' : 'Session')
                }
                value={sessionID}
                disable
                onChange={() => {}}
                renderRightIcon={() => null}
                placeholderStyle={styles.sessionText}
              />

              {ordersStopped !== null && (
                <View style={styles.sessionStatusRow}>
                  <View
                    style={[
                      styles.sessionStatusDot,
                      ordersStopped && styles.sessionStatusDotStopped,
                    ]}
                  />
                  <Text
                    style={[
                      styles.sessionStatusText,
                      ordersStopped && styles.sessionStatusTextStopped,
                    ]}
                  >
                    {ordersStopped
                      ? showStartSession
                        ? 'Orders stopped - Start Session to open them'
                        : 'Orders stopped'
                      : 'Orders open'}
                  </Text>
                </View>
              )}

              {machineState?.closed && machineState.reason && (
                <Text style={styles.customerNote}>
                  Customers see: {machineState.reason}
                </Text>
              )}
            </View>

            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Trays</Text>
              {traysLoading ? (
                <ActivityIndicator size="small" color={Colors.primaryColor} />
              ) : (
                <Text style={styles.sectionHint}>
                  {viewOnly ? 'View only' : 'Tap a tray to load food'}
                </Text>
              )}
            </View>

            {TRAY_IDS.map(trayID => {
              const tray = trays[trayID - 1];
              return (
                <FoodCard
                  key={trayID}
                  trayID={trayID}
                  data={
                    tray && {
                      foodName: tray.foodName ?? undefined,
                      restaurantName: restaurantName(tray) ?? undefined,
                      stock: tray.stock,
                      costPerBox: boxCost(tray),
                      image: tray.imageUrl ? imageSource(tray.imageUrl) : undefined,
                      stopped: tray.stopOrder,
                      // A closed machine is shown once, above the trays;
                      // a stopped tray has its own chip
                      notice:
                        tray.available ||
                        tray.unavailableCode === 'MachineClosed' ||
                        tray.unavailableCode === 'OrderingPaused'
                          ? undefined
                          : tray.unavailableReason ?? undefined,
                    }
                  }
                  onPress={viewOnly ? undefined : () => openTray(trayID)}
                />
              );
            })}

          </ScrollView>

          {/* Opens orders for the session once the trays are loaded */}
          {showStartSession && (
          <View style={styles.footer}>
            <AppButton
              onPress={saveChanges}
              loading={busy}
              textColor={Colors.white}
              buttonColor={Colors.primaryColor}
              width="100%"
              buttonText={busy ? 'Saving...' : 'Start Session'}
            />
          </View>
          )}
        </>
      )}

      {/* TRAY POPUP */}

      <Modal
        animationType="slide"
        transparent={true}
        visible={editTrayID !== null}
        onRequestClose={closeTray}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>

            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>
                Tray {editTrayID}
              </Text>
              <Text style={[styles.switchLabel, !trayEnabled && styles.switchLabelOff]}>
                {trayEnabled ? 'Active' : 'Disabled'}
              </Text>
              <Switch
                value={trayEnabled}
                onValueChange={handleToggleTray}
                // An empty tray has nothing to stop
                disabled={!editTray || trayBusy}
                trackColor={{ false: Colors.borderColor, true: Colors.primaryColor }}
                thumbColor={Colors.white}
              />
            </View>

            <View style={styles.stockRow}>
              <View style={styles.stockBox}>
                <Text style={styles.stockText}>Avl Stock : {editStock}</Text>
              </View>
              <TouchableOpacity
                style={[styles.clearButton, (trayBusy || saving) && styles.clearButtonBusy]}
                onPress={clearTray}
                disabled={trayBusy || saving}
                activeOpacity={0.8}
              >
                <Text style={styles.clearText}>Clear</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Restaurant</Text>
            <Dropdown
              style={[styles.field, editRestaurantID !== null && styles.fieldSelected]}
              selectedTextStyle={styles.dDText}
              activeColor={Colors.infoContaienrColor}
              data={restaurants}
              maxHeight={300}
              labelField="restaurantName"
              valueField="restaurantID"
              placeholder="Select Resturant"
              onChange={handleChangeResturant}
              value={editRestaurantID}
              placeholderStyle={styles.placeholderStyle}
              itemTextStyle={styles.itemTextStyle}
              containerStyle={styles.dropdownContainer}
            />

            <Text style={styles.fieldLabel}>Food</Text>
            <Dropdown
              style={[styles.field, editFoodID !== null && styles.fieldSelected]}
              selectedTextStyle={styles.dDText}
              activeColor={Colors.infoContaienrColor}
              data={editRestaurantID ? foodsByRestaurant[editRestaurantID] ?? [] : []}
              maxHeight={300}
              labelField="foodName"
              valueField="foodRestaurantID"
              placeholder="Select Food"
              onChange={handleChangeFood}
              value={editFoodID}
              placeholderStyle={styles.placeholderStyle}
              itemTextStyle={styles.itemTextStyle}
              containerStyle={styles.dropdownContainer}
            />

            {foodDiffers ? (
              <Text style={styles.noticeText}>
                Does the tray hold a different food from the one recorded? Use
                Correct Food. The quantity ({editStock} left) and the sales stay
                as they are.
              </Text>
            ) : (
            <>
            <Text style={styles.fieldLabel}>Quantity</Text>
            <View style={styles.countContainer}>
              <TouchableOpacity
                onPress={decreasecount}
                style={styles.countButton}
                activeOpacity={0.8}
              >
                <Text style={styles.countButtonText}>−</Text>
              </TouchableOpacity>

              {/* Mockup: "25 +20" is the stock, then the change */}
              <View style={styles.count}>
                {editStock > 0 ? (
                  <Text style={styles.countText}>
                    <Text style={styles.countStock}>{editStock}</Text>
                    {count !== 0 && (
                      <Text style={count > 0 ? styles.countPlus : styles.countMinus}>
                        {` ${count > 0 ? '+' : ''}${count}`}
                      </Text>
                    )}
                  </Text>
                ) : (
                  <Text style={styles.countText}>{count}</Text>
                )}
              </View>

              <TouchableOpacity
                onPress={addcount}
                style={styles.countButton}
                activeOpacity={0.8}
              >
                <Text style={styles.countButtonText}>+</Text>
              </TouchableOpacity>
            </View>
            </>
            )}

            {popupError !== '' && (
              <Text style={styles.errorText}>{popupError}</Text>
            )}

            {popupNotice !== '' && (
              <Text style={styles.noticeText}>{popupNotice}</Text>
            )}

            <View style={styles.buttonGroup}>
              <AppButton
                onPress={closeTray}
                textColor={Colors.white}
                buttonColor={Colors.rejectedColor}
                size="medium"
                style={styles.buttonFlex}
                buttonText="Cancel"
              />
              <AppButton
                onPress={saveTray}
                // Enabled only once + or - has changed the quantity, or
                // another food is picked for a loaded tray
                disabled={trayBusy || (count === 0 && !foodDiffers)}
                loading={saving}
                textColor={Colors.white}
                buttonColor={foodDiffers ? Colors.appOrange : Colors.primaryColor}
                size="medium"
                style={styles.buttonFlex}
                buttonText={
                  saving ? 'Saving...' : foodDiffers ? 'Correct Food' : 'Add'
                }
              />
            </View>

            {/* Correct Food: the reason is recorded with the change */}
            {correctOpen && (
              <View style={styles.confirmOverlay}>
                <View style={styles.confirmBox}>
                  <View style={styles.warningBadge}>
                    <Image source={WarningIcon} style={styles.warningIcon} />
                  </View>
                  <Text style={styles.confirmTitle}>Correct the food?</Text>
                  <Text style={styles.confirmQuestion}>
                    Only the recorded food changes. Unpaid orders for the old
                    food will fail and need a refund.
                  </Text>
                  <TextInput
                    value={correctReason}
                    onChangeText={text => {
                      setCorrectReason(text);
                      setCorrectError('');
                    }}
                    placeholder="Reason, e.g. trays 1 and 2 were swapped"
                    placeholderTextColor={Colors.text40}
                    maxLength={REASON_MAX}
                    multiline
                    style={styles.reasonInput}
                  />
                  {correctError !== '' && (
                    <Text style={styles.errorText}>{correctError}</Text>
                  )}
                  <View style={styles.confirmButtons}>
                    <AppButton
                      onPress={() => setCorrectOpen(false)}
                      disabled={correcting}
                      textColor={Colors.text20}
                      buttonColor={Colors.lightGrey}
                      size="small"
                      style={styles.buttonFlex}
                      buttonText="Cancel"
                    />
                    <AppButton
                      onPress={correctFood}
                      loading={correcting}
                      textColor={Colors.white}
                      buttonColor={Colors.appOrange}
                      size="small"
                      style={styles.buttonFlex}
                      buttonText="Correct"
                    />
                  </View>
                </View>
              </View>
            )}

            {/* Disable / enable confirmation, inside the popup */}
            {confirmAction !== null && (
              <View style={styles.confirmOverlay}>
                <View style={styles.confirmBox}>
                  {confirmAction === 'disable' ? (
                    <View style={styles.warningBadge}>
                      <Image source={WarningIcon} style={styles.warningIcon} />
                    </View>
                  ) : (
                    <View style={styles.successBadge}>
                      <Text style={styles.successMark}>✓</Text>
                    </View>
                  )}
                  <Text style={styles.confirmTitle}>
                    {confirmAction === 'disable'
                      ? 'Disabling will stop further orders'
                      : 'Enabling will resume orders'}
                  </Text>
                  <Text style={styles.confirmQuestion}>
                    Do you want to proceed?
                  </Text>
                  <View style={styles.confirmButtons}>
                    <AppButton
                      onPress={() => setConfirmAction(null)}
                      disabled={trayBusy}
                      textColor={Colors.text20}
                      buttonColor={Colors.lightGrey}
                      size="small"
                      style={styles.buttonFlex}
                      buttonText="Cancel"
                    />
                    <AppButton
                      onPress={runConfirmAction}
                      loading={trayBusy}
                      textColor={Colors.white}
                      buttonColor={
                        confirmAction === 'disable'
                          ? Colors.rejectedColor
                          : Colors.primaryColor
                      }
                      size="small"
                      style={styles.buttonFlex}
                      buttonText="OK"
                    />
                  </View>
                </View>
              </View>
            )}

          </View>
        </View>
      </Modal>

    </View>
  );
};

export default UpdateFood;


// ==================================================
// OPTION CARD (radio button with a description)
// ==================================================

type OptionCardProps = {
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
};

const OptionCard = ({ title, description, selected, onPress }: OptionCardProps) => (
  <TouchableOpacity
    style={[styles.optionCard, selected && styles.optionCardSelected]}
    onPress={onPress}
    activeOpacity={0.8}
  >
    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
      {selected && <View style={styles.radioInner} />}
    </View>
    <View style={styles.optionText}>
      <Text style={styles.optionTitle}>{title}</Text>
      <Text style={styles.optionDesc}>{description}</Text>
    </View>
  </TouchableOpacity>
);


// ==================================================
// FOOD CARD COMPONENT
// ==================================================

type FoodCardProps = {
  trayID: number;
  // null for an empty tray
  data: {
    foodName?: string;
    restaurantName?: string;
    stock?: number;
    costPerBox?: number;
    image?: { uri: string };
    // Orders are stopped for the tray
    stopped?: boolean;
    // Why customers can't order from the tray, such as "Sold out"
    notice?: string;
  } | null;
  // Left out when the tray can only be viewed
  onPress?: () => void;
};

const LOW_STOCK = 5;

const FoodCard = ({ trayID, data, onPress }: FoodCardProps) => {

  const stock = data?.stock ?? 0;
  const fill = Math.min(stock / STOCK_BAR_FULL, 1) * 100;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={!onPress}
      style={[styles.trayCard, !data && styles.trayCardEmpty]}
    >

      {/* LEFT SIDE - IMAGE */}

      <View style={styles.trayImageBox}>
        {data?.image ? (
          <Image source={data.image} style={styles.foodImage} />
        ) : (
          onPress && <Image source={AddIcon} style={styles.addIcon} />
        )}
        <View style={styles.trayBadge}>
          <Text style={styles.trayBadgeText}>Tray {trayID}</Text>
        </View>
      </View>

      {/* RIGHT SIDE - DETAILS */}

      <View style={styles.trayInfo}>
        {data ? (
          <>
            <View style={styles.trayTopRow}>
              <Text style={[styles.restaurantText, styles.trayTopText]} numberOfLines={1}>
                {data.restaurantName ?? ''}
              </Text>
              {data.stopped && (
                <View style={styles.stoppedChip}>
                  <Text style={styles.stoppedChipText}>Stopped</Text>
                </View>
              )}
            </View>
            <Text style={styles.foodNameText} numberOfLines={1}>
              {data.foodName?.trim()}
            </Text>
            {!!data.notice && (
              <Text style={styles.trayNotice} numberOfLines={1}>
                {data.notice}
              </Text>
            )}

            <View style={styles.statsRow}>
              <View>
                <Text style={styles.statLabel}>Quantity</Text>
                <Text style={styles.statValue}>{stock}</Text>
              </View>
              <View style={styles.statRight}>
                <Text style={styles.statLabel}>Box Cost</Text>
                <Text style={[styles.statValue, styles.costValue]}>
                  {data.costPerBox != null ? `₹${data.costPerBox}` : '-'}
                </Text>
              </View>
            </View>

            {/* How full the tray is */}
            <View style={styles.stockTrack}>
              <View
                style={[
                  styles.stockFill,
                  { width: `${fill}%` },
                  stock <= LOW_STOCK && styles.stockFillLow,
                ]}
              />
            </View>
          </>
        ) : (
          <>
            <Text style={styles.emptyTitle}>No Data</Text>
            <Text style={styles.emptyHint}>
              {onPress ? 'Tap to add food' : 'Nothing loaded'}
            </Text>
          </>
        )}
      </View>

    </TouchableOpacity>
  );
};


// ==================================================
// STYLES
// ==================================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },

  // SESSION SCREEN

  screenCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },

  formCard: {
    padding: 24,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    elevation: 2,
  },

  formTitle: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  formDesc: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  linkButton: {
    alignSelf: 'center',
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 24,
  },

  linkText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text40,
  },

  // FORM FIELDS

  fieldLabel: {
    alignSelf: 'flex-start',
    marginTop: 18,
    marginBottom: 6,
    fontSize: 13,
    letterSpacing: 0.5,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text40,
  },

  field: {
    alignSelf: 'stretch',
    height: 54,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: Colors.borderColor,
    paddingHorizontal: 16,
    backgroundColor: Colors.white,
  },

  fieldSelected: {
    borderColor: Colors.primaryColor,
    backgroundColor: Colors.infoContaienrColor,
  },

  // TRAY LIST

  traysContent: {
    padding: 16,
    paddingBottom: 24,
  },

  headerCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    elevation: 2,
  },

  headerLabel: {
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text40,
  },

  headerValue: {
    marginTop: 4,
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  sessionStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },

  sessionStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
    backgroundColor: Colors.statusGreen,
  },

  sessionStatusDotStopped: {
    backgroundColor: Colors.rejectedColor,
  },

  sessionStatusText: {
    flex: 1,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.statusGreen,
  },

  sessionStatusTextStopped: {
    color: Colors.rejectedColor,
  },

  trayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  trayTopText: {
    flex: 1,
  },

  stoppedChip: {
    marginLeft: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.rejectedColor,
  },

  stoppedChipText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    color: Colors.rejectedColor,
  },

  clearButtonBusy: {
    opacity: 0.5,
  },

  headerDivider: {
    height: 1,
    backgroundColor: Colors.borderColor,
    marginVertical: 12,
  },

  sessionField: {
    marginTop: 6,
    height: 44,
    borderRadius: 10,
    paddingHorizontal: 14,
    backgroundColor: Colors.infoContaienrColor,
  },

  sessionText: {
    fontSize: 17,
    fontFamily: 'Inter-SemiBold',
    color: Colors.countButtonColor,
  },

  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 10,
    paddingHorizontal: 4,
  },

  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: Colors.text20,
  },

  sectionHint: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  // TRAY CARD

  trayCard: {
    flexDirection: 'row',
    height: 124,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    overflow: 'hidden',
    elevation: 2,
  },

  trayCardEmpty: {
    borderStyle: 'dashed',
    elevation: 0,
  },

  trayImageBox: {
    width: 120,
    height: '100%',
    backgroundColor: Colors.lightGrey,
    justifyContent: 'center',
    alignItems: 'center',
  },

  foodImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },

  addIcon: {
    width: 40,
    height: 40,
    resizeMode: 'contain',
  },

  trayBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: Colors.countButtonColor,
  },

  trayBadgeText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: Colors.white,
  },

  trayInfo: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
  },

  restaurantText: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: Colors.appOrange,
  },

  foodNameText: {
    marginTop: 2,
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },

  statRight: {
    alignItems: 'flex-end',
  },

  statLabel: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  statValue: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: Colors.text20,
  },

  costValue: {
    color: Colors.countButtonColor,
  },

  stockTrack: {
    height: 6,
    marginTop: 8,
    borderRadius: 3,
    backgroundColor: Colors.lightGrey,
    overflow: 'hidden',
  },

  stockFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Colors.statusGreen,
  },

  stockFillLow: {
    backgroundColor: Colors.appOrange,
  },

  trayNotice: {
    marginTop: 2,
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: Colors.rejectedColor,
  },

  customerNote: {
    marginTop: 8,
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  reasonInput: {
    alignSelf: 'stretch',
    minHeight: 72,
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: Colors.text10,
    textAlignVertical: 'top',
  },

  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text20,
  },

  emptyHint: {
    marginTop: 4,
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  footer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.borderColor,
    alignItems: 'center',
  },

  // DROPDOWNS

  placeholderStyle: {
    color: Colors.text40,
    fontSize: 16,
  },

  itemTextStyle: {
    color: Colors.text10,
    fontSize: 16,
  },

  dropdownContainer: {
    backgroundColor: Colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },

  dDText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: Colors.text20,
  },

  // MODALS

  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },

  modalContent: {
    backgroundColor: Colors.white,
    padding: 20,
    width: WIN_WIDTH - 40,
    borderRadius: 20,
    alignItems: 'center',
  },

  modalTitle: {
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
    textAlign: 'center',
  },

  modalSubtitle: {
    marginTop: 4,
    marginBottom: 8,
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  successBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 12,
    backgroundColor: Colors.primaryColor,
    alignItems: 'center',
    justifyContent: 'center',
  },

  successMark: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: Colors.white,
  },

  warningBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 12,
    backgroundColor: `${Colors.rejectedColor}1A`,
    alignItems: 'center',
    justifyContent: 'center',
  },

  warningIcon: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },

  confirmText: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
    textAlign: 'center',
    marginTop: 10,
  },

  errorText: {
    marginTop: 14,
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: Colors.rejectedColor,
    textAlign: 'center',
  },

  noticeText: {
    marginTop: 14,
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: Colors.appOrange,
    textAlign: 'center',
  },

  // OPTION CARDS

  optionCard: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.white,
  },

  optionCardSelected: {
    borderColor: Colors.primaryColor,
    backgroundColor: Colors.infoContaienrColor,
  },

  optionText: {
    flex: 1,
    marginLeft: 14,
  },

  optionTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  optionDesc: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
  },

  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.text40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  radioOuterSelected: {
    borderColor: Colors.primaryColor,
  },

  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primaryColor,
  },

  // TRAY POPUP

  popupHeader: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
  },

  popupTitle: {
    flex: 1,
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
  },

  switchLabel: {
    marginRight: 4,
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: Colors.statusGreen,
  },

  switchLabelOff: {
    color: Colors.rejectedColor,
  },

  stockRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    height: 56,
    marginTop: 16,
  },

  stockBox: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: Colors.lightGrey,
    justifyContent: 'center',
  },

  stockText: {
    fontSize: 18,
    color: Colors.text20,
    fontFamily: 'Inter-SemiBold',
  },

  clearButton: {
    marginLeft: 10,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: Colors.rejectedColor,
    alignItems: 'center',
    justifyContent: 'center',
  },

  clearText: {
    fontSize: 16,
    color: Colors.white,
    fontFamily: 'Inter-Bold',
  },

  confirmOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
  },

  confirmBox: {
    width: '100%',
    padding: 20,
    borderRadius: 16,
    backgroundColor: Colors.white,
    alignItems: 'center',
  },

  confirmTitle: {
    fontSize: 17,
    fontFamily: 'Inter-Bold',
    color: Colors.text10,
    textAlign: 'center',
  },

  confirmQuestion: {
    marginTop: 6,
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: Colors.text40,
    textAlign: 'center',
  },

  confirmButtons: {
    flexDirection: 'row',
    gap: 12,
    alignSelf: 'stretch',
    marginTop: 20,
  },

  // COUNT

  countContainer: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    height: 60,
  },

  countButton: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: Colors.countButtonColor,
    alignItems: 'center',
    justifyContent: 'center',
  },

  countButtonText: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: Colors.white,
  },

  count: {
    flex: 1,
    marginHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
    borderColor: `${Colors.countButtonColor}40`,
    backgroundColor: Colors.white,
  },

  countText: {
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    color: Colors.text20,
  },

  countStock: {
    color: Colors.text40,
    fontFamily: 'Inter-Medium',
  },

  countPlus: {
    color: Colors.statusGreen,
  },

  countMinus: {
    color: Colors.rejectedColor,
  },

  // BUTTONS

  buttonGroup: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },

  // A button sharing its row equally with the others
  buttonFlex: {
    flex: 1,
    width: 'auto',
  },

});
