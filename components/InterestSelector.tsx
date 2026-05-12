import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colours, radius, spacing } from '../styles/theme';

type InterestSelectorProps = {
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
};

export function InterestSelector({ options, selected, onChange }: InterestSelectorProps) {
  const toggle = (option: string) => {
    onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);
  };

  return (
    <View style={styles.wrap}>
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <Pressable
            accessibilityRole="button"
            key={option}
            onPress={() => toggle(option)}
            style={[styles.chip, active && styles.activeChip]}
          >
            <Text style={[styles.chipText, active && styles.activeText]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  activeChip: {
    borderColor: colours.blue,
    backgroundColor: colours.blueSoft,
  },
  chipText: {
    color: colours.charcoal,
    fontWeight: '700',
  },
  activeText: {
    color: colours.blue,
  },
});
