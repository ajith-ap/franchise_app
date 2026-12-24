import {Modal, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import React, {useEffect, useState} from 'react';
import {Colors} from '../assets/colors';
import {isoDate, MONTHS, WEEKDAYS} from '../utils/date';

type Props = {
  visible: boolean;
  title: string;
  // Dates are yyyy-MM-dd
  value: string;
  maxDate: string;
  onSelect: (date: string) => void;
  onClose: () => void;
};

const CalendarModal = ({
  visible,
  title,
  value,
  maxDate,
  onSelect,
  onClose,
}: Props) => {
  // First day of the month on show
  const [monthStart, setMonthStart] = useState(`${value.slice(0, 7)}-01`);

  // Always open on the month of the selected date
  useEffect(() => {
    if (visible) {
      setMonthStart(`${value.slice(0, 7)}-01`);
    }
  }, [visible, value]);

  const year = Number(monthStart.slice(0, 4));
  const month = Number(monthStart.slice(5, 7)) - 1;

  const blanks = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const dayCount = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array(blanks).fill(null),
    ...Array.from({length: dayCount}, (_, i) => i + 1),
  ];

  const nextMonth = isoDate(year, month + 1, 1);
  const canGoNext = nextMonth <= maxDate;

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <Text style={styles.title}>{title}</Text>

          <View style={styles.monthRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              style={styles.arrow}
              onPress={() => setMonthStart(isoDate(year, month - 1, 1))}>
              <Text style={styles.arrowText}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.month}>
              {MONTHS[month]} {year}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Next month"
              disabled={!canGoNext}
              style={[styles.arrow, !canGoNext && styles.faded]}
              onPress={() => setMonthStart(nextMonth)}>
              <Text style={styles.arrowText}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.grid}>
            {WEEKDAYS.map(day => (
              <View key={day} style={styles.cell}>
                <Text style={styles.weekday}>{day}</Text>
              </View>
            ))}
            {cells.map((day, index) => {
              if (day === null) {
                return <View key={`blank-${index}`} style={styles.cell} />;
              }
              const date = isoDate(year, month, day);
              const selected = date === value;
              const disabled = date > maxDate;
              return (
                <View key={date} style={styles.cell}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`${day} ${MONTHS[month]} ${year}`}
                    accessibilityState={{selected, disabled}}
                    disabled={disabled}
                    style={[styles.day, selected && styles.daySelected]}
                    onPress={() => onSelect(date)}>
                    <Text
                      style={[
                        styles.dayText,
                        disabled && styles.faded,
                        selected && styles.dayTextSelected,
                      ]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.cancel}
            onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default CalendarModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  box: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: Colors.white,
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text10,
    textAlign: 'center',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
  },
  month: {
    flex: 1,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text20,
    textAlign: 'center',
  },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.lightGrey,
  },
  arrowText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 24,
    lineHeight: 28,
    color: Colors.text20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    // Just under 1/7, so rounding never pushes Saturday to the next line
    width: '14.28%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekday: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    color: Colors.text40,
  },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: Colors.countButtonColor,
  },
  dayText: {
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    color: Colors.text10,
  },
  dayTextSelected: {
    fontFamily: 'Inter-Bold',
    color: Colors.white,
  },
  faded: {
    opacity: 0.3,
  },
  cancel: {
    height: 48,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text40,
  },
});
