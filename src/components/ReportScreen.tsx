import {
  ActivityIndicator,
  ImageSourcePropType,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useSelector} from 'react-redux';
import Toast from 'react-native-toast-message';
import {Colors} from '../assets/colors';
import {getErrorMessage, isSuccess} from '../api/apiClient';
import {ReportFigures, ReportResult} from '../api/userService';
import {RootState} from '../store';
import {formatDate} from '../utils/date';
import {formatMoney} from '../utils/money';
import {ReportGroup} from '../utils/reportHtml';
import {openPdf, SavedPdf, saveReportPdf} from '../utils/reportPdf';
import {AppAppBar} from './AppAppBar';
import AppButton from './AppButton';
import ConfirmDialog from './ConfirmDialog';
import DateSelector, {DateFieldProps} from './DateSelector';
import EmptyState from './EmptyState';

type Props<T> = {
  title: string;
  icon: ImageSourcePropType;
  dates: DateFieldProps[];
  hint?: string;
  // The API refuses operators
  ownerOnly?: boolean;
  // Wrap in useCallback: the report reloads whenever this changes
  load: (machineID: number) => Promise<ReportResult<T>>;
  onLoaded?: (report: T) => void;
  toGroups: (report: T) => ReportGroup[];
};

const boxesText = (boxes: number) =>
  `${boxes} ${boxes === 1 ? 'box' : 'boxes'}`;

function ReportScreen<T extends ReportFigures>({
  title,
  icon,
  dates,
  hint,
  ownerOnly,
  load,
  onLoaded,
  toGroups,
}: Props<T>) {
  const machine = useSelector(
    (state: RootState) => state.machine.selectedMachine,
  );
  const machineID = machine?.machineID;

  const [report, setReport] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [savedPdf, setSavedPdf] = useState<SavedPdf | null>(null);

  // Only the newest request may change the screen: an older, slower reply
  // would show figures for a date that is no longer selected.
  const latest = useRef(0);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  const blocked = !!ownerOnly && (forbidden || machine?.mappingType === 'S');

  const fetchReport = useCallback(async () => {
    const request = ++latest.current;
    if (!machineID || (ownerOnly && machine?.mappingType === 'S')) {
      setLoading(false);
      return;
    }
    try {
      const res = await load(machineID);
      if (request !== latest.current) {
        return;
      }
      if (!isSuccess(res) || !res.data) {
        setReport(null);
        setError(res?.message || 'Unable to load the report');
        return;
      }
      setError('');
      setReport(res.data);
      onLoadedRef.current?.(res.data);
    } catch (e: any) {
      if (request !== latest.current) {
        return;
      }
      setReport(null);
      setForbidden(e?.response?.status === 403);
      setError(getErrorMessage(e, 'Unable to load the report'));
    } finally {
      if (request === latest.current) {
        setLoading(false);
      }
    }
  }, [load, machineID, machine?.mappingType, ownerOnly]);

  const reload = useCallback(() => {
    setReport(null);
    setError('');
    setLoading(true);
    fetchReport();
  }, [fetchReport]);

  useEffect(() => {
    reload();
    return () => {
      // Ignore replies that arrive after leaving the screen. This ref is a
      // counter, not a view, so its newest value is the right one to change.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      latest.current++;
    };
  }, [reload]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReport();
    setRefreshing(false);
  };

  if (!machineID || blocked) {
    return (
      <View style={styles.screen}>
        <AppAppBar text={title} />
        <EmptyState
          icon={icon}
          title={machineID ? 'Owner only' : 'No machine selected'}
          text={
            machineID
              ? 'Only the owner of this machine can see this report.'
              : 'Please select your machine on the Home screen first.'
          }
        />
      </View>
    );
  }

  const groups = report ? toGroups(report) : [];

  const download = async () => {
    if (!report || downloading) {
      return;
    }
    const days = dates.map(date => date.value);
    const now = new Date();
    const time = [now.getHours(), now.getMinutes()]
      .map(part => String(part).padStart(2, '0'))
      .join(':');
    const today = [now.getDate(), now.getMonth() + 1, now.getFullYear()]
      .map(part => String(part).padStart(2, '0'))
      .join('-');

    setDownloading(true);
    try {
      const saved = await saveReportPdf(
        {
          title,
          machineName: machine.machineName,
          machineID,
          period: days.map(formatDate).join(' to '),
          createdAt: `${today}, ${time}`,
          totals: report,
          groups,
        },
        [title, machineID, ...days].join('_'),
      );
      setSavedPdf(saved);
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Download failed',
        text2: e?.message || 'Unable to create the PDF. Please try again.',
      });
    } finally {
      setDownloading(false);
    }
  };

  const openSaved = async () => {
    if (!savedPdf) {
      return;
    }
    setSavedPdf(null);
    try {
      await openPdf(savedPdf);
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Unable to open the PDF',
        text2: 'Install a PDF app, then open the file from Downloads.',
      });
    }
  };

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
        <EmptyState icon={icon} title="Report unavailable" text={error} />
        <AppButton
          onPress={reload}
          textColor={Colors.white}
          width="100%"
          buttonText="Try Again"
        />
      </>
    );
  } else if (groups.length === 0) {
    body = (
      <EmptyState
        icon={icon}
        title="No sales"
        text={`There are no paid orders for ${
          dates.length > 1 ? 'these dates' : 'this day'
        }.`}
      />
    );
  } else {
    body = groups.map(group => (
      <View key={group.key} style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.texts}>
            <Text style={styles.cardTitle}>{group.title}</Text>
            <Text style={styles.small}>{boxesText(group.figures.boxes)}</Text>
          </View>
          <Text style={styles.cardTotal}>
            {formatMoney(group.figures.total)}
          </Text>
        </View>

        {group.rows.map(row => (
          <View key={row.key} style={styles.row}>
            <View style={styles.texts}>
              <Text style={styles.rowTitle}>{row.title}</Text>
              {!!row.subtitle && (
                <Text style={styles.small}>{row.subtitle}</Text>
              )}
              <Text style={styles.small}>{boxesText(row.figures.boxes)}</Text>
            </View>
            <Text style={styles.rowTotal}>
              {formatMoney(row.figures.total)}
            </Text>
          </View>
        ))}
      </View>
    ));
  }

  return (
    <View style={styles.screen}>
      <AppAppBar text={title} />
      <DateSelector fields={dates} />
      {!!hint && <Text style={styles.hint}>{hint}</Text>}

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
        {body}
      </ScrollView>

      {report && !loading && (
        <View style={styles.totalBar}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Food</Text>
            <Text style={styles.totalValue}>
              {formatMoney(report.foodAmount)}
            </Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Service charge</Text>
            <Text style={styles.totalValue}>
              {formatMoney(report.serviceCharge)}
            </Text>
          </View>
          <View style={[styles.totalRow, styles.grandRow]}>
            <Text style={styles.grandLabel}>
              Total ({boxesText(report.boxes)})
            </Text>
            <Text style={styles.grandValue}>{formatMoney(report.total)}</Text>
          </View>
          <Text style={styles.note}>
            Tax included. Platform fee not included.
          </Text>
          {groups.length > 0 && (
            <AppButton
              onPress={download}
              loading={downloading}
              disabled={refreshing}
              textColor={Colors.white}
              size="small"
              width="100%"
              style={styles.download}
              buttonText={downloading ? 'Creating PDF...' : 'Download PDF'}
            />
          )}
        </View>
      )}

      <ConfirmDialog
        success
        visible={!!savedPdf}
        title="Report downloaded"
        message={`${savedPdf?.name ?? ''} is saved in your Downloads folder.`}
        cancelText="Close"
        confirmText="Open"
        onCancel={() => setSavedPdf(null)}
        onConfirm={openSaved}
      />
    </View>
  );
}

export default ReportScreen;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  hint: {
    marginTop: -6,
    marginBottom: 10,
    paddingHorizontal: 16,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.text40,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  machine: {
    marginBottom: 12,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text20,
  },
  center: {
    flex: 1,
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // GROUPS

  card: {
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: Colors.infoContaienrColor,
  },
  texts: {
    flex: 1,
    marginRight: 12,
  },
  cardTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    color: Colors.text10,
  },
  cardTotal: {
    fontFamily: 'Inter-Bold',
    fontSize: 17,
    color: Colors.countButtonColor,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.borderColor,
  },
  rowTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: Colors.text20,
  },
  rowTotal: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: Colors.text10,
  },
  small: {
    marginTop: 2,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.text40,
  },

  // TOTAL

  totalBar: {
    margin: 16,
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: Colors.countButtonColor,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  totalLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: Colors.white,
  },
  totalValue: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.white,
  },
  grandRow: {
    marginTop: 4,
  },
  grandLabel: {
    flexShrink: 1,
    marginRight: 12,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.white,
  },
  grandValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: Colors.white,
  },
  download: {
    marginTop: 12,
  },
  note: {
    marginTop: 4,
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    color: Colors.white,
  },
});
