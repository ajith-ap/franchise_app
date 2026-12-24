import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import React from 'react';
import {Colors} from '../assets/colors';

type Props<T extends string | number> = {
  options: {value: T; label: string}[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

// A row of buttons of which one is selected, such as a period or a filter
function Chips<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
}: Props<T>) {
  return (
    <View style={styles.row}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <TouchableOpacity
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            disabled={disabled || selected}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{selected}}
            style={[styles.chip, selected && styles.chipSelected]}>
            <Text style={[styles.text, selected && styles.textSelected]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default Chips;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.white,
  },
  chipSelected: {
    borderColor: Colors.countButtonColor,
    backgroundColor: Colors.countButtonColor,
  },
  text: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.text20,
  },
  textSelected: {
    color: Colors.white,
  },
});
