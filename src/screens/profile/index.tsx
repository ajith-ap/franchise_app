import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import React, {useEffect, useState} from 'react';
import {useSelector} from 'react-redux';
import Toast from 'react-native-toast-message';
import {Colors} from '../../assets/colors';
import {ContactUsIcon} from '../../assets/images';
import {AppAppBar} from '../../components/AppAppBar';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import {getErrorMessage, isSuccess} from '../../api/apiClient';
import {
  CurrentUser,
  getCurrentUser,
  updateUser,
  UserChanges,
} from '../../api/userService';
import {RootState, useAppDispatch} from '../../store';
import {setNames} from '../../store/slices/authSlice';

type Form = Required<UserChanges>;
type Errors = Partial<Record<keyof Form | 'submit', string>>;

const NAME_MAX = 50;
const EMAIL_MAX = 254;
const ADDRESS_MAX = 255;
const FIELDS: (keyof Form)[] = [
  'firstName',
  'lastName',
  'email',
  'secondaryMobileNumber',
  'address',
];
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const toForm = (user: CurrentUser | null): Form => ({
  firstName: user?.firstName ?? '',
  lastName: user?.lastName ?? '',
  email: user?.email ?? '',
  // User/Me doesn't return these: they start empty and are sent only when
  // the user types something
  secondaryMobileNumber: '',
  address: '',
});

const Profile = () => {
  const dispatch = useAppDispatch();
  const userID = useSelector((state: RootState) => state.auth.userID);

  // undefined: loading; null: failed
  const [user, setUser] = useState<CurrentUser | null | undefined>(undefined);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState<Form>(toForm(null));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoadError('');
    setUser(undefined);
    try {
      const me = await getCurrentUser();
      if (!me) {
        setUser(null);
        setLoadError('Unable to load your profile');
        return;
      }
      setUser(me);
      setForm(toForm(me));
    } catch (error) {
      setUser(null);
      setLoadError(getErrorMessage(error, 'Unable to load your profile'));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setField = (key: keyof Form, value: string) => {
    setForm(prev => ({...prev, [key]: value}));
    setErrors(prev => ({...prev, [key]: undefined, submit: undefined}));
  };

  // Only what changed is sent; an empty optional field is left out
  const changes = (): UserChanges => {
    const result: UserChanges = {};
    const first = form.firstName.trim();
    const last = form.lastName.trim();
    const email = form.email.trim().toLowerCase();
    if (first !== (user?.firstName ?? '')) {
      result.firstName = first;
    }
    if (last !== (user?.lastName ?? '')) {
      result.lastName = last;
    }
    if (email !== (user?.email ?? '').toLowerCase()) {
      result.email = email;
    }
    if (form.secondaryMobileNumber) {
      result.secondaryMobileNumber = form.secondaryMobileNumber;
    }
    if (form.address.trim()) {
      result.address = form.address.trim();
    }
    return result;
  };

  const validate = (): Errors => {
    const result: Errors = {};
    if (!form.firstName.trim()) {
      result.firstName = 'Enter your first name';
    }
    if (!form.lastName.trim()) {
      result.lastName = 'Enter your last name';
    }
    const email = form.email.trim();
    if (email && !isEmail(email)) {
      result.email = 'Enter a valid e-mail address';
    }
    if (
      form.secondaryMobileNumber &&
      !/^\d{10}$/.test(form.secondaryMobileNumber)
    ) {
      result.secondaryMobileNumber = 'Enter a 10-digit mobile number';
    }
    return result;
  };

  // The API names the input at fault in "field"
  const showError = (res?: {message?: string; field?: string}) => {
    const message = res?.message || 'Unable to save your profile';
    const field = FIELDS.find(key => key === res?.field);
    setErrors(field ? {[field]: message} : {submit: message});
  };

  const save = async () => {
    if (saving || !userID || !user) {
      return;
    }
    const found = validate();
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      return;
    }
    const changed = changes();
    if (!Object.keys(changed).length) {
      setErrors({submit: 'Nothing has changed.'});
      return;
    }

    setSaving(true);
    try {
      const res = await updateUser(userID, changed);
      if (!isSuccess(res)) {
        showError(res);
        return;
      }
      const updated: CurrentUser = {
        ...user,
        firstName: changed.firstName ?? user.firstName,
        lastName: changed.lastName ?? user.lastName,
        email: changed.email ?? user.email,
      };
      setUser(updated);
      setForm(toForm(updated));
      dispatch(
        setNames({firstName: updated.firstName, lastName: updated.lastName}),
      );
      Toast.show({
        type: 'success',
        text1: 'Profile Saved',
        text2: 'Your details are updated',
      });
    } catch (error: any) {
      showError({
        ...error?.response?.data,
        message: getErrorMessage(error, 'Unable to save your profile'),
      });
    } finally {
      setSaving(false);
    }
  };

  const input = (
    key: keyof Form,
    label: string,
    props: Partial<React.ComponentProps<typeof TextInput>> = {},
  ) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={[styles.input, !!errors[key] && styles.inputInvalid]}
        value={form[key]}
        onChangeText={text => setField(key, text)}
        placeholderTextColor={Colors.text40}
        editable={!saving}
        {...props}
      />
      {!!errors[key] && <Text style={styles.error}>{errors[key]}</Text>}
    </>
  );

  if (user === undefined) {
    return (
      <View style={styles.screen}>
        <AppAppBar text="My Profile" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primaryColor} />
        </View>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.screen}>
        <AppAppBar text="My Profile" />
        <EmptyState
          icon={ContactUsIcon}
          title="Profile unavailable"
          text={loadError || 'Unable to load your profile'}
        />
        <View style={styles.retry}>
          <AppButton
            onPress={load}
            width="100%"
            textColor={Colors.white}
            buttonText="Try Again"
          />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AppAppBar text="My Profile" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.cardLabel}>MOBILE NUMBER</Text>
          <Text style={styles.mobile}>{user.mobileNumber ?? '-'}</Text>
          <Text style={styles.hint}>
            You sign in with this number. To change it, please contact support.
          </Text>
        </View>

        <View style={styles.card}>
          {input('firstName', 'First Name', {
            maxLength: NAME_MAX,
            autoCapitalize: 'words',
          })}
          {input('lastName', 'Last Name', {
            maxLength: NAME_MAX,
            autoCapitalize: 'words',
          })}
          {input('email', 'E-mail', {
            maxLength: EMAIL_MAX,
            keyboardType: 'email-address',
            autoCapitalize: 'none',
            autoCorrect: false,
            placeholder: 'name@example.com',
          })}
          <Text style={styles.hint}>Owners must keep an e-mail address.</Text>
          {input('secondaryMobileNumber', 'Second Mobile Number (optional)', {
            maxLength: 10,
            keyboardType: 'phone-pad',
            placeholder: 'Leave empty to keep it as it is',
            onChangeText: text =>
              setField('secondaryMobileNumber', text.replace(/\D/g, '')),
          })}
          {input('address', 'Address (optional)', {
            maxLength: ADDRESS_MAX,
            multiline: true,
            placeholder: 'Leave empty to keep it as it is',
            style: [
              styles.input,
              styles.address,
              !!errors.address && styles.inputInvalid,
            ],
          })}

          {!!errors.submit && <Text style={styles.submit}>{errors.submit}</Text>}

          <AppButton
            onPress={save}
            loading={saving}
            width="100%"
            textColor={Colors.white}
            style={styles.save}
            buttonText={saving ? 'Saving...' : 'Save'}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default Profile;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retry: {
    padding: 16,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    padding: 18,
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.white,
  },
  cardLabel: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    letterSpacing: 1,
    color: Colors.text40,
  },
  mobile: {
    marginTop: 4,
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.text10,
  },
  label: {
    marginTop: 14,
    marginBottom: 6,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    color: Colors.text40,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    color: Colors.text10,
    backgroundColor: Colors.white,
  },
  inputInvalid: {
    borderColor: Colors.rejectedColor,
  },
  address: {
    minHeight: 80,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  hint: {
    marginTop: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    color: Colors.text40,
  },
  error: {
    marginTop: 4,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.rejectedColor,
  },
  submit: {
    marginTop: 14,
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.rejectedColor,
    textAlign: 'center',
  },
  save: {
    marginTop: 20,
  },
});
