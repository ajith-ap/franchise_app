import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useSelector} from 'react-redux';
import {Colors} from '../../assets/colors';
import {HelpIcon} from '../../assets/images';
import {AppAppBar} from '../../components/AppAppBar';
import AppButton from '../../components/AppButton';
import Chips from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import {getErrorMessage} from '../../api/apiClient';
import {Complaint, getComplaints} from '../../api/userService';
import {RootState} from '../../store';
import {formatDate, formatTimestamp, lastDays} from '../../utils/date';

type Status = 'all' | 'Open' | 'Responded';

const PERIODS = [
  {value: 7, label: '7 days'},
  {value: 30, label: '30 days'},
  {value: 92, label: '3 months'},
];
const STATUSES: {value: Status; label: string}[] = [
  {value: 'all', label: 'All'},
  {value: 'Open', label: 'Open'},
  {value: 'Responded', label: 'Answered'},
];
const CATEGORIES: Record<string, string> = {
  FoodQuality: 'Food quality',
  WrongItem: 'Wrong item',
  PaymentRefund: 'Payment or refund',
  MachineFault: 'Machine fault',
  Other: 'Other',
};

// Owners only: complaints about the selected machine. Read-only: the admin
// team answers them on the admin website.
const Complaints = () => {
  const machine = useSelector(
    (state: RootState) => state.machine.selectedMachine,
  );
  const machineID = machine?.machineID;
  const isOperator = machine?.mappingType === 'S';

  const [days, setDays] = useState(30);
  const [status, setStatus] = useState<Status>('all');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    if (!machineID || isOperator) {
      setLoading(false);
      return;
    }
    const request = ++latest.current;
    setError('');
    try {
      const result = await getComplaints({
        machineID,
        ...lastDays(days),
        status: status === 'all' ? undefined : status,
      });
      if (request === latest.current) {
        setComplaints(result);
      }
    } catch (e: any) {
      if (request === latest.current) {
        setForbidden(e?.response?.status === 403);
        setError(getErrorMessage(e, 'Unable to load the complaints'));
      }
    } finally {
      if (request === latest.current) {
        setLoading(false);
      }
    }
  }, [machineID, isOperator, days, status]);

  useEffect(() => {
    setLoading(true);
    setComplaints([]);
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!machineID || isOperator || forbidden) {
    return (
      <View style={styles.screen}>
        <AppAppBar text="Complaints" />
        <EmptyState
          icon={HelpIcon}
          title={machineID ? 'Owner only' : 'No machine selected'}
          text={
            machineID
              ? 'Only the owner of this machine can see its complaints.'
              : 'Please select your machine on the Home screen first.'
          }
        />
      </View>
    );
  }

  const openCount = complaints.filter(c => c.status === 'Open').length;

  let body;
  if (loading) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primaryColor} />
      </View>
    );
  } else if (error) {
    body = (
      <>
        <EmptyState icon={HelpIcon} title="Complaints unavailable" text={error} />
        <AppButton
          onPress={() => {
            setLoading(true);
            load();
          }}
          width="100%"
          textColor={Colors.white}
          buttonText="Try Again"
        />
      </>
    );
  } else if (!complaints.length) {
    body = (
      <EmptyState
        icon={HelpIcon}
        title="No complaints"
        text="No customer has complained about this machine in this period."
      />
    );
  } else {
    body = (
      <>
        <Text style={styles.count}>
          {complaints.length}{' '}
          {complaints.length === 1 ? 'complaint' : 'complaints'}
          {status === 'all' && openCount ? `, ${openCount} open` : ''}
        </Text>
        {complaints.map(complaint => (
          <ComplaintCard key={complaint.complaintID} complaint={complaint} />
        ))}
      </>
    );
  }

  return (
    <View style={styles.screen}>
      <AppAppBar text="Complaints" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primaryColor]}
          />
        }>
        <Text style={styles.machine} numberOfLines={1}>
          {machine?.machineName}
        </Text>
        <Chips options={PERIODS} value={days} onChange={setDays} />
        <View style={styles.gap} />
        <Chips options={STATUSES} value={status} onChange={setStatus} />
        <Text style={styles.hint}>
          Complaints are answered by the support team.
        </Text>
        <View style={styles.body}>{body}</View>
      </ScrollView>
    </View>
  );
};

export default Complaints;

const ComplaintCard = ({complaint}: {complaint: Complaint}) => {
  const open = complaint.status === 'Open';
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.category}>
          {(complaint.category && CATEGORIES[complaint.category]) ||
            complaint.category ||
            'Complaint'}
        </Text>
        <View style={[styles.statusChip, open && styles.statusChipOpen]}>
          <Text style={[styles.statusText, open && styles.statusTextOpen]}>
            {open ? 'Open' : 'Answered'}
          </Text>
        </View>
      </View>
      <Text style={styles.small}>
        {formatTimestamp(complaint.createdAt)} · No. {complaint.complaintID}
      </Text>

      <Text style={styles.text}>{complaint.complaintText}</Text>

      <Text style={styles.small}>
        Purchase {formatDate(complaint.purchaseDate)}
        {complaint.orderID ? ` · Order ${complaint.orderID}` : ''}
        {complaint.mobileNumber ? ` · ${complaint.mobileNumber}` : ''}
      </Text>

      {!!complaint.responseText && (
        <View style={styles.answer}>
          <Text style={styles.answerLabel}>
            ANSWER
            {complaint.respondedAt
              ? ` · ${formatTimestamp(complaint.respondedAt)}`
              : ''}
          </Text>
          <Text style={styles.answerText}>{complaint.responseText}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  content: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: 32,
  },
  machine: {
    marginBottom: 12,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text20,
  },
  gap: {
    height: 10,
  },
  hint: {
    marginTop: 10,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.text40,
  },
  body: {
    flex: 1,
    marginTop: 16,
  },
  center: {
    flex: 1,
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    marginBottom: 10,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    color: Colors.text40,
  },
  card: {
    padding: 16,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.white,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  category: {
    flex: 1,
    marginRight: 12,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    color: Colors.text10,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.infoContaienrColor,
  },
  statusChipOpen: {
    backgroundColor: Colors.rejectedColor,
  },
  statusText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    color: Colors.statusGreen,
  },
  statusTextOpen: {
    color: Colors.white,
  },
  small: {
    marginTop: 2,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.text40,
  },
  text: {
    marginVertical: 10,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text10,
  },
  answer: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.infoContaienrColor,
  },
  answerLabel: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.text40,
  },
  answerText: {
    marginTop: 4,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text20,
  },
});
