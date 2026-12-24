import {
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, {useCallback, useEffect, useState} from 'react';
import {useSelector} from 'react-redux';
import Toast from 'react-native-toast-message';

import {Colors} from '../../assets/colors';
import {WarningIcon} from '../../assets/images';
import {AppAppBar} from '../../components/AppAppBar';
import AppButton from '../../components/AppButton';
import {RootState} from '../../store';
import {getErrorMessage, isSuccess} from '../../api/apiClient';
import {
  getCurrentSession,
  MachineSessionInfo,
  startMachineSession,
  stopMachineSession,
} from '../../api/userService';

type Action = 'start' | 'stop';

// The API sends UTC; a time without a zone is read as UTC
const formatUpdated = (value?: string) => {
  if (!value) {
    return '';
  }
  const hasZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(value);
  const date = new Date(hasZone ? value : `${value}Z`);
  if (isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}-${pad(
    date.getMonth() + 1,
  )}-${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const CONFIRM = {
  start: {
    title: 'Start customer orders?',
    text: 'Customers will be able to order food from this machine again.',
    button: 'Start Orders',
  },
  stop: {
    title: 'Stop customer orders?',
    text: 'Customers will not be able to order from this machine until orders are started again.',
    button: 'Stop Orders',
  },
};

const StopOrder = () => {
  const selectedMachine = useSelector(
    (state: RootState) => state.machine.selectedMachine,
  );
  const machineID = selectedMachine?.machineID;

  // undefined: not loaded yet; null: no session saved for the machine
  const [session, setSession] = useState<MachineSessionInfo | null | undefined>(
    undefined,
  );
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [confirm, setConfirm] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSession = useCallback(async () => {
    if (!machineID) {
      return;
    }
    setLoadError('');
    try {
      setSession(await getCurrentSession(machineID));
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Unable to load the order status'));
    }
  }, [machineID]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSession();
    setRefreshing(false);
  };

  const runAction = async () => {
    if (!confirm || busy || !machineID) {
      return;
    }
    const action = confirm;
    const stop = action === 'stop';
    setBusy(true);

    try {
      const res = stop
        ? await stopMachineSession(machineID)
        : await startMachineSession(machineID);

      if (!isSuccess(res)) {
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: res?.message || `Unable to ${action} orders`,
        });
        return;
      }

      // Read it back to be sure the change was saved
      const current = await getCurrentSession(machineID);
      setSession(current);

      if (!current || current.stopSession !== stop) {
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: `Orders were not ${
            stop ? 'stopped' : 'started'
          }. Please try again.`,
        });
        return;
      }

      Toast.show({
        type: 'success',
        text1: stop ? 'Orders Stopped' : 'Orders Started',
        text2: stop
          ? 'Customers cannot order from this machine now'
          : 'Customers can order from this machine now',
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: getErrorMessage(error, `Unable to ${action} orders`),
      });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const loading = session === undefined && !loadError;
  const stopped = session?.stopSession === true;
  const open = session?.stopSession === false;
  // Without a saved session the API refuses both actions (404)
  const canAct = !!machineID && !!session;
  const updated = formatUpdated(session?.lastUpdated);

  let statusTitle = 'Loading...';
  let statusText = 'Checking whether this machine is taking orders.';
  if (loadError) {
    statusTitle = 'Status unavailable';
    statusText = `${loadError}. Pull down to try again.`;
  } else if (session === null) {
    statusTitle = 'No active session';
    statusText = 'Start a new session from Update Food before taking orders.';
  } else if (session) {
    statusTitle = stopped ? 'Orders are stopped' : 'Orders are open';
    statusText = stopped
      ? 'Customers cannot order from this machine.'
      : 'Customers can order food from this machine.';
  }

  const tone = stopped
    ? Colors.rejectedColor
    : open
    ? Colors.statusGreen
    : Colors.text40;

  return (
    <View style={styles.screen}>
      <AppAppBar shade color={Colors.white} text="Stop Order" />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primaryColor]}
          />
        }>
        {/* Machine */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>MACHINE</Text>
          <Text style={styles.machineName} numberOfLines={2}>
            {selectedMachine?.machineName ?? 'No machine selected'}
          </Text>
          {!!selectedMachine && (
            <Text style={styles.machineCode}>
              Machine ID {selectedMachine.machineID}
            </Text>
          )}
        </View>

        {/* Status */}
        <View style={[styles.card, styles.statusCard]}>
          <View style={[styles.ringOuter, {backgroundColor: `${tone}14`}]}>
            <View style={[styles.ringInner, {backgroundColor: `${tone}29`}]}>
              <View style={[styles.ringCore, {backgroundColor: tone}]} />
            </View>
          </View>

          <Text style={[styles.statusTitle, {color: tone}]}>{statusTitle}</Text>
          <Text style={styles.statusText}>{statusText}</Text>

          {session && (
            <View style={styles.details}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Session</Text>
                <Text style={styles.detailValue}>
                  {session.foodSessionName ?? '-'}
                </Text>
              </View>
              {!!session.updatedByName && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Changed by</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {session.updatedByName}
                  </Text>
                </View>
              )}
              {!!updated && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Last changed</Text>
                  <Text style={styles.detailValue}>{updated}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <AppButton
            onPress={() => setConfirm('stop')}
            disabled={!canAct || stopped || loading}
            buttonColor={Colors.rejectedColor}
            textColor={Colors.white}
            width="100%"
            buttonText="Stop Orders"
          />
          <AppButton
            onPress={() => setConfirm('start')}
            disabled={!canAct || open || loading}
            textColor={Colors.white}
            width="100%"
            buttonText="Start Orders"
          />
        </View>

        <Text style={styles.hint}>
          This stops or starts every tray of the machine. To stop a single tray,
          use its switch in Update Food.
        </Text>
      </ScrollView>

      {/* Confirmation */}
      <Modal
        animationType="fade"
        transparent
        visible={confirm !== null}
        onRequestClose={() => !busy && setConfirm(null)}>
        <View style={styles.backdrop}>
          {confirm && (
            <View style={styles.modalBox}>
              {confirm === 'stop' ? (
                <View style={styles.warningBadge}>
                  <Image source={WarningIcon} style={styles.warningIcon} />
                </View>
              ) : (
                <View style={styles.successBadge}>
                  <Text style={styles.successMark}>✓</Text>
                </View>
              )}

              <Text style={styles.modalTitle}>{CONFIRM[confirm].title}</Text>
              <Text style={styles.modalText}>{CONFIRM[confirm].text}</Text>

              <View style={styles.modalButtons}>
                <AppButton
                  onPress={() => setConfirm(null)}
                  disabled={busy}
                  textColor={Colors.text20}
                  buttonColor={Colors.lightGrey}
                  size="medium"
                  style={styles.buttonFlex}
                  buttonText="Cancel"
                />
                <AppButton
                  onPress={runAction}
                  loading={busy}
                  textColor={Colors.white}
                  buttonColor={
                    confirm === 'stop'
                      ? Colors.rejectedColor
                      : Colors.primaryColor
                  }
                  size="medium"
                  style={styles.buttonFlex}
                  buttonText={CONFIRM[confirm].button}
                />
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

export default StopOrder;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },

  content: {
    padding: 16,
    paddingBottom: 32,
  },

  card: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },

  cardLabel: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    letterSpacing: 1,
    color: Colors.text40,
  },

  machineName: {
    marginTop: 4,
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text10,
  },

  machineCode: {
    marginTop: 2,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: Colors.text40,
  },

  // STATUS

  statusCard: {
    alignItems: 'center',
    paddingVertical: 28,
  },

  ringOuter: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },

  ringInner: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },

  ringCore: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },

  statusTitle: {
    marginTop: 18,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    textAlign: 'center',
  },

  statusText: {
    marginTop: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text40,
    textAlign: 'center',
  },

  details: {
    alignSelf: 'stretch',
    marginTop: 20,
    padding: 14,
    borderRadius: 12,
    backgroundColor: Colors.infoContaienrColor,
  },

  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },

  detailLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: Colors.text40,
  },

  detailValue: {
    flexShrink: 1,
    marginLeft: 12,
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.text20,
    textAlign: 'right',
  },

  // ACTIONS

  actions: {
    gap: 12,
  },

  hint: {
    marginTop: 16,
    paddingHorizontal: 8,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    lineHeight: 19,
    color: Colors.text40,
    textAlign: 'center',
  },

  // CONFIRMATION

  backdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },

  modalBox: {
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    backgroundColor: Colors.white,
  },

  warningBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${Colors.rejectedColor}1A`,
  },

  warningIcon: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },

  successBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryColor,
  },

  successMark: {
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    color: Colors.white,
  },

  modalTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text10,
    textAlign: 'center',
  },

  modalText: {
    marginTop: 8,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text40,
    textAlign: 'center',
  },

  modalButtons: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },

  buttonFlex: {
    flex: 1,
    width: 'auto',
  },
});
