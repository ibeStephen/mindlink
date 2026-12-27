// ─────────────────────────────────────────────────────────────
// src/components/Button.tsx
//
// Reusable button component with consistent MindLink styling.
// Supports primary, ghost, and danger variants.
//
// Usage:
//   <Button label="Save entry" onPress={handleSave} />
//   <Button label="Cancel" variant="ghost" onPress={onCancel} />
//   <Button label="Delete" variant="danger" onPress={onDelete} />
//   <Button label="Saving..." isLoading />
// ─────────────────────────────────────────────────────────────

import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, BorderRadius } from '../theme';

type Variant = 'primary' | 'ghost' | 'danger';

type Props = {
  label:      string;
  onPress:    () => void;
  variant?:   Variant;
  isLoading?: boolean;
  disabled?:  boolean;
  icon?:      string;          // Ionicons name
  fullWidth?: boolean;
  style?:     ViewStyle;
};

export default function Button({
  label,
  onPress,
  variant   = 'primary',
  isLoading = false,
  disabled  = false,
  icon,
  fullWidth = true,
  style,
}: Props) {

  const isDisabled = disabled || isLoading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        styles[variant],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
    >
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? Colors.bgDark : Colors.teal}
        />
      ) : (
        <View style={styles.inner}>
          {icon && (
            <Ionicons
              name={icon as never}
              size={16}
              color={
                variant === 'primary' ? Colors.bgDark
                : variant === 'danger' ? Colors.error
                : Colors.teal
              }
            />
          )}
          <Text style={[styles.label, styles[`${variant}Label` as keyof typeof styles]]}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius:    BorderRadius.md,
    paddingVertical: 14,
    alignItems:      'center',
    justifyContent:  'center',
    minHeight:       50,
  },
  fullWidth: {
    width: '100%',
  },
  inner: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           8,
  },

  // ── Variants ─────────────────────────────────────────────
  primary: {
    backgroundColor: Colors.teal,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth:     1,
    borderColor:     Colors.border,
  },
  danger: {
    backgroundColor: 'transparent',
    borderWidth:     1,
    borderColor:     'rgba(226,75,74,0.35)',
  },

  disabled: {
    opacity: 0.5,
  },

  // ── Labels ───────────────────────────────────────────────
  label: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.md,
  },
  primaryLabel: {
    color: Colors.bgDark,
  },
  ghostLabel: {
    color: Colors.teal,
  },
  dangerLabel: {
    color: Colors.error,
  },
});
