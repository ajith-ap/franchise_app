import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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
import {getSavedMobileNumber} from '../../utils/storage';
import {getErrorMessage, isSuccess} from '../../api/apiClient';
import {
  addOperator,
  getOperatorsByMachine,
  OperatorInfo,
  removeOperator,
} from '../../api/userService';

// The API allows one owner and at most three active operators per machine
const MAX_USERS = 4;
const MAX_OPERATORS = MAX_USERS - 1;
const NAME_MAX = 50;

type Form = {
  firstName: string;
  lastName: string;
  mobileNumber: string;
  // Optional: used only when the person is new to the system
  email: string;
};

const EMAIL_MAX = 254;
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const FORM_FIELDS: (keyof Form)[] = [
  'firstName',
  'lastName',
  'mobileNumber',
  'email',
];

type FormErrors = Partial<Record<keyof Form | 'submit', string>>;

// The API names the input at fault in "field": show the message under it
const errorFor = (
  res: {message?: string; field?: string} | undefined,
  fallback: string,
): FormErrors => {
  const message = res?.message || fallback;
  const field = FORM_FIELDS.find(key => key === res?.field);
  return field ? {[field]: message} : {submit: message};
};

const fullName = (first?: string | null, last?: string | null) =>
  [first, last].filter(Boolean).join(' ').trim();

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('') || '?';

// 98765 43210
const formatMobile = (mobile?: string | null) =>
  mobile && /^\d{10}$/.test(mobile)
    ? `${mobile.slice(0, 5)} ${mobile.slice(5)}`
    : mobile ?? '-';

const MachineUsers = () => {
  const selectedMachine = useSelector(
    (state: RootState) => state.machine.selectedMachine,
  );
  const auth = useSelector((state: RootState) => state.auth);
  const machineID = selectedMachine?.machineID;
  const isOperator = selectedMachine?.mappingType === 'S';

  const [ownerMobile, setOwnerMobile] = useState<string | null>(null);
  const ownerName = fullName(auth.firstName, auth.lastName) || 'You';

  // undefined: not loaded yet
  const [operators, setOperators] = useState<OperatorInfo[] | undefined>(
    undefined,
  );
  const [loadError, setLoadError] = useState('');
  const [noAccess, setNoAccess] = useState(isOperator);
  const [refreshing, setRefreshing] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<Form>({
    firstName: '',
    lastName: '',
    mobileNumber: '',
    email: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const [toRemove, setToRemove] = useState<OperatorInfo | null>(null);
  const [removing, setRemoving] = useState(false);

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  const loadOperators = useCallback(async () => {
    if (!machineID || isOperator) {
      return;
    }
    setLoadError('');
    try {
      setOperators(await getOperatorsByMachine(machineID));
      setNoAccess(false);
    } catch (error: any) {
      if (error.response?.status === 403) {
        setNoAccess(true);
      } else {
        setLoadError(getErrorMessage(error, 'Unable to load the operators'));
      }
    }
  }, [machineID, isOperator]);

  useEffect(() => {
    loadOperators();
  }, [loadOperators]);

  useEffect(() => {
    getSavedMobileNumber()
      .then(setOwnerMobile)
      .catch(() => setOwnerMobile(null));
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOperators();
    setRefreshing(false);
  };

  const operatorCount = operators?.length ?? 0;
  const isFull = operatorCount >= MAX_OPERATORS;

  // --------------------------------------------------
  // ADD OPERATOR
  // --------------------------------------------------

  const openForm = () => {
    setForm({firstName: '', lastName: '', mobileNumber: '', email: ''});
    setErrors({});
    setFormOpen(true);
  };

  const closeForm = () => {
    if (!submitting) {
      setFormOpen(false);
    }
  };

  const setField = (key: keyof Form, value: string) => {
    setForm(prev => ({...prev, [key]: value}));
    setErrors(prev => ({...prev, [key]: undefined, submit: undefined}));
  };

  const validate = (): FormErrors => {
    const result: FormErrors = {};
    const first = form.firstName.trim();
    const last = form.lastName.trim();
    const mobile = form.mobileNumber;

    if (!first) {
      result.firstName = 'Enter the first name';
    } else if (first.length > NAME_MAX) {
      result.firstName = `At most ${NAME_MAX} characters`;
    } else if (/\d/.test(first)) {
      result.firstName = "A name can't contain numbers";
    }

    if (!last) {
      result.lastName = 'Enter the last name';
    } else if (last.length > NAME_MAX) {
      result.lastName = `At most ${NAME_MAX} characters`;
    } else if (/\d/.test(last)) {
      result.lastName = "A name can't contain numbers";
    }

    if (!mobile) {
      result.mobileNumber = 'Enter the mobile number';
    } else if (!/^\d{10}$/.test(mobile)) {
      result.mobileNumber = 'Enter a 10-digit mobile number';
    } else if (ownerMobile && mobile === ownerMobile) {
      result.mobileNumber = 'This is your own number';
    } else if (operators?.some(op => op.mobileNumber === mobile)) {
      result.mobileNumber = 'This person is already an operator here';
    }

    const email = form.email.trim();
    if (email && (email.length > EMAIL_MAX || !isEmail(email))) {
      result.email = 'Enter a valid e-mail address';
    }

    if (isFull) {
      result.submit = `This machine already has ${MAX_USERS} users, the most allowed.`;
    }
    return result;
  };

  const submitForm = async () => {
    if (submitting || !machineID) {
      return;
    }
    const found = validate();
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      return;
    }

    setSubmitting(true);

    try {
      // Always the machine selected on Home
      const res = await addOperator({
        machineID,
        mobileNumber: form.mobileNumber,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim() || undefined,
      });

      if (!isSuccess(res)) {
        setErrors(errorFor(res, 'Unable to add the operator'));
        return;
      }

      setFormOpen(false);
      Toast.show({
        type: 'success',
        text1: 'Operator Added',
        text2: `${fullName(
          form.firstName.trim(),
          form.lastName.trim(),
        )} can now use ${selectedMachine?.machineName ?? 'this machine'}`,
      });
      loadOperators();
    } catch (error: any) {
      setErrors(
        errorFor(
          {...error?.response?.data, message: getErrorMessage(error, 'Unable to add the operator')},
          'Unable to add the operator',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // --------------------------------------------------
  // REMOVE OPERATOR
  // --------------------------------------------------

  const confirmRemove = async () => {
    if (!toRemove?.mobileNumber || !machineID || removing) {
      return;
    }
    const name =
      fullName(toRemove.firstName, toRemove.lastName) || 'The operator';
    setRemoving(true);

    try {
      const res = await removeOperator(machineID, toRemove.mobileNumber);

      if (!isSuccess(res)) {
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: res?.message || 'Unable to remove the operator',
        });
        return;
      }

      Toast.show({
        type: 'success',
        text1: 'Operator Removed',
        text2: `${name} can no longer use this machine`,
      });
      await loadOperators();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: getErrorMessage(error, 'Unable to remove the operator'),
      });
    } finally {
      setRemoving(false);
      setToRemove(null);
    }
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  const renderOperators = () => {
    if (loadError) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Couldn't load the operators</Text>
          <Text style={styles.emptyText}>{loadError}. Pull down to retry.</Text>
        </View>
      );
    }
    if (operators === undefined) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Loading operators...</Text>
        </View>
      );
    }
    if (operators.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>No operators yet</Text>
          <Text style={styles.emptyText}>
            Add up to {MAX_OPERATORS} operators who can load food and manage
            this machine.
          </Text>
        </View>
      );
    }
    return operators.map(op => {
      const name = fullName(op.firstName, op.lastName) || 'Operator';
      return (
        <View key={op.userID} style={styles.userRow}>
          <View style={[styles.avatar, styles.avatarOperator]}>
            <Text style={styles.avatarText}>{initials(name)}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.userMobile}>
              {formatMobile(op.mobileNumber)}
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.removeButton,
              !op.mobileNumber && styles.removeButtonDisabled,
            ]}
            onPress={() => setToRemove(op)}
            disabled={!op.mobileNumber}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${name}`}>
            <Text style={styles.removeText}>Remove</Text>
          </TouchableOpacity>
        </View>
      );
    });
  };

  return (
    <View style={styles.screen}>
      <AppAppBar shade color={Colors.white} text="Machine Users" />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          noAccess ? undefined : (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[Colors.primaryColor]}
            />
          )
        }>
        {/* Machine */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>MACHINE</Text>
          <Text style={styles.machineName} numberOfLines={2}>
            {selectedMachine?.machineName ?? 'No machine selected'}
          </Text>
          {!noAccess && operators !== undefined && (
            <View style={styles.countRow}>
              <View style={styles.countTrack}>
                <View
                  style={[
                    styles.countFill,
                    {width: `${((1 + operatorCount) / MAX_USERS) * 100}%`},
                    isFull && styles.countFillFull,
                  ]}
                />
              </View>
              <Text style={styles.countText}>
                {1 + operatorCount} of {MAX_USERS} users
              </Text>
            </View>
          )}
        </View>

        {noAccess ? (
          <View style={styles.card}>
            <View style={styles.warningBadge}>
              <Image source={WarningIcon} style={styles.warningIcon} />
            </View>
            <Text style={styles.noAccessTitle}>Owner only</Text>
            <Text style={styles.noAccessText}>
              {isOperator
                ? "You are an operator on this machine. Only the machine's owner can add or remove operators."
                : "Only the machine's owner can add or remove operators."}
            </Text>
          </View>
        ) : (
          <>
            {/* Owner */}
            <Text style={styles.sectionTitle}>Owner</Text>
            <View style={styles.userRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(ownerName)}</Text>
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName} numberOfLines={1}>
                  {ownerName}
                </Text>
                <Text style={styles.userMobile}>
                  {formatMobile(ownerMobile)}
                </Text>
              </View>
              <View style={styles.ownerChip}>
                <Text style={styles.ownerChipText}>Owner</Text>
              </View>
            </View>

            {/* Operators */}
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>
                Operators ({operatorCount}/{MAX_OPERATORS})
              </Text>
            </View>
            {renderOperators()}

            <View style={styles.addArea}>
              <AppButton
                onPress={openForm}
                disabled={isFull || operators === undefined || !!loadError}
                textColor={Colors.white}
                width="100%"
                buttonText="+ Add Operator"
              />
              {isFull && (
                <Text style={styles.fullText}>
                  This machine has {MAX_USERS} users (1 owner and{' '}
                  {MAX_OPERATORS} operators), the most allowed. Remove an
                  operator to add another.
                </Text>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* ADD OPERATOR FORM */}
      <Modal
        animationType="slide"
        transparent
        visible={formOpen}
        onRequestClose={closeForm}>
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.sheet}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.sheetTitle}>Add Operator</Text>
              <Text style={styles.sheetDesc}>
                A new operator signs in with an OTP sent to this number and sets
                a PIN.
              </Text>

              <Text style={styles.fieldLabel}>First Name</Text>
              <TextInput
                style={[
                  styles.field,
                  styles.input,
                  !!errors.firstName && styles.fieldInvalid,
                ]}
                value={form.firstName}
                onChangeText={text => setField('firstName', text)}
                placeholder="First name"
                placeholderTextColor={Colors.text40}
                autoCapitalize="words"
                maxLength={NAME_MAX}
                editable={!submitting}
                returnKeyType="next"
              />
              {!!errors.firstName && (
                <Text style={styles.fieldError}>{errors.firstName}</Text>
              )}

              <Text style={styles.fieldLabel}>Last Name</Text>
              <TextInput
                style={[
                  styles.field,
                  styles.input,
                  !!errors.lastName && styles.fieldInvalid,
                ]}
                value={form.lastName}
                onChangeText={text => setField('lastName', text)}
                placeholder="Last name"
                placeholderTextColor={Colors.text40}
                autoCapitalize="words"
                maxLength={NAME_MAX}
                editable={!submitting}
                returnKeyType="next"
              />
              {!!errors.lastName && (
                <Text style={styles.fieldError}>{errors.lastName}</Text>
              )}

              <Text style={styles.fieldLabel}>Mobile Number</Text>
              <TextInput
                style={[
                  styles.field,
                  styles.input,
                  !!errors.mobileNumber && styles.fieldInvalid,
                ]}
                value={form.mobileNumber}
                // Digits only
                onChangeText={text =>
                  setField('mobileNumber', text.replace(/\D/g, ''))
                }
                placeholder="10-digit mobile number"
                placeholderTextColor={Colors.text40}
                keyboardType="phone-pad"
                maxLength={10}
                editable={!submitting}
              />
              {!!errors.mobileNumber && (
                <Text style={styles.fieldError}>{errors.mobileNumber}</Text>
              )}

              <Text style={styles.fieldLabel}>E-mail (optional)</Text>
              <TextInput
                style={[
                  styles.field,
                  styles.input,
                  !!errors.email && styles.fieldInvalid,
                ]}
                value={form.email}
                onChangeText={text => setField('email', text)}
                placeholder="name@example.com"
                placeholderTextColor={Colors.text40}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={EMAIL_MAX}
                editable={!submitting}
              />
              {!!errors.email && (
                <Text style={styles.fieldError}>{errors.email}</Text>
              )}
              <Text style={styles.fieldHint}>
                Used only if this person is new to the app.
              </Text>

              {!!errors.submit && (
                <Text style={styles.submitError}>{errors.submit}</Text>
              )}

              <View style={styles.buttonRow}>
                <AppButton
                  onPress={closeForm}
                  disabled={submitting}
                  textColor={Colors.text20}
                  buttonColor={Colors.lightGrey}
                  size="medium"
                  style={styles.buttonFlex}
                  buttonText="Cancel"
                />
                <AppButton
                  onPress={submitForm}
                  loading={submitting}
                  textColor={Colors.white}
                  size="medium"
                  style={styles.buttonFlex}
                  buttonText="Submit"
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* REMOVE CONFIRMATION */}
      <Modal
        animationType="fade"
        transparent
        visible={toRemove !== null}
        onRequestClose={() => !removing && setToRemove(null)}>
        <View style={[styles.backdrop, styles.backdropCenter]}>
          <View style={styles.confirmBox}>
            <View style={styles.warningBadge}>
              <Image source={WarningIcon} style={styles.warningIcon} />
            </View>
            <Text style={styles.confirmTitle}>Remove operator?</Text>
            <Text style={styles.confirmText}>
              {fullName(toRemove?.firstName, toRemove?.lastName) ||
                'This operator'}{' '}
              ({formatMobile(toRemove?.mobileNumber)}) will no longer be able to
              use {selectedMachine?.machineName ?? 'this machine'}.
            </Text>
            <View style={styles.buttonRow}>
              <AppButton
                onPress={() => setToRemove(null)}
                disabled={removing}
                textColor={Colors.text20}
                buttonColor={Colors.lightGrey}
                size="medium"
                style={styles.buttonFlex}
                buttonText="Cancel"
              />
              <AppButton
                onPress={confirmRemove}
                loading={removing}
                textColor={Colors.white}
                buttonColor={Colors.rejectedColor}
                size="medium"
                style={styles.buttonFlex}
                buttonText="OK"
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default MachineUsers;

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
    marginBottom: 8,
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

  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },

  countTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: Colors.lightGrey,
  },

  countFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.primaryColor,
  },

  countFillFull: {
    backgroundColor: Colors.appOrange,
  },

  countText: {
    marginLeft: 12,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    color: Colors.text40,
  },

  // SECTIONS

  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    marginTop: 18,
    marginBottom: 10,
    marginLeft: 4,
    fontFamily: 'Inter-Bold',
    fontSize: 17,
    color: Colors.text10,
  },

  // USER ROWS

  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 10,
    borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },

  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.countButtonColor,
  },

  avatarOperator: {
    backgroundColor: Colors.appGreen,
  },

  avatarText: {
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    color: Colors.white,
  },

  userInfo: {
    flex: 1,
    marginLeft: 12,
  },

  userName: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text10,
  },

  userMobile: {
    marginTop: 2,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: Colors.text40,
  },

  ownerChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.infoContaienrColor,
  },

  ownerChipText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    color: Colors.countButtonColor,
  },

  removeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.rejectedColor,
  },

  removeButtonDisabled: {
    opacity: 0.4,
  },

  removeText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    color: Colors.rejectedColor,
  },

  emptyBox: {
    padding: 20,
    marginBottom: 10,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderColor,
  },

  emptyTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text20,
  },

  emptyText: {
    marginTop: 4,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text40,
    textAlign: 'center',
  },

  addArea: {
    marginTop: 8,
  },

  fullText: {
    marginTop: 10,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    lineHeight: 19,
    color: Colors.text40,
    textAlign: 'center',
  },

  noAccessTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text10,
    textAlign: 'center',
  },

  noAccessText: {
    marginTop: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text40,
    textAlign: 'center',
  },

  // FORM

  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },

  backdropCenter: {
    justifyContent: 'center',
    padding: 20,
  },

  sheet: {
    maxHeight: '90%',
    padding: 20,
    paddingBottom: 28,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: Colors.white,
  },

  sheetTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    color: Colors.text10,
  },

  sheetDesc: {
    marginTop: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text40,
  },

  fieldLabel: {
    marginTop: 16,
    marginBottom: 6,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    letterSpacing: 0.5,
    color: Colors.text40,
  },

  field: {
    height: 54,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: Colors.borderColor,
    paddingHorizontal: 16,
    backgroundColor: Colors.white,
  },

  fieldInvalid: {
    borderColor: Colors.rejectedColor,
  },

  input: {
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    color: Colors.text10,
  },

  fieldHint: {
    marginTop: 4,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    color: Colors.text40,
  },
  fieldError: {
    marginTop: 4,
    marginLeft: 4,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.rejectedColor,
  },

  submitError: {
    marginTop: 14,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: Colors.rejectedColor,
    textAlign: 'center',
  },

  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },

  buttonFlex: {
    flex: 1,
    width: 'auto',
  },

  // CONFIRMATION

  confirmBox: {
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    backgroundColor: Colors.white,
  },

  warningBadge: {
    alignSelf: 'center',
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

  confirmTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text10,
    textAlign: 'center',
  },

  confirmText: {
    marginTop: 8,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text40,
    textAlign: 'center',
  },
});
