import React from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { currencySymbol } from '../../../utils/currency';

import { createStyles } from '../screens/add.styles';
import type { ExpenseMember, SplitType } from '../types';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

interface ExpenseSplitConfigurationModel {
  isSingleMemberGroup: boolean;
  members: ExpenseMember[];
  showPayerOptions: boolean;
  setShowPayerOptions: (visible: boolean) => void;
  payerId: string;
  setPayerId: (id: string) => void;
  currentUserId: string;
  showSplitOptions: boolean;
  setShowSplitOptions: (visible: boolean) => void;
  splitType: SplitType;
  setSplitType: (type: SplitType) => void;
  selectedParticipantIds: string[];
  setSelectedParticipantIds: (ids: string[]) => void;
  amountStr: string;
  selectedCurrency: string;
  exactAmounts: Record<string, string>;
  setExactAmounts: (amounts: Record<string, string>) => void;
  percentages: Record<string, string>;
  setPercentages: (percentages: Record<string, string>) => void;
}

export function ExpenseSplitConfiguration({ model }: { model: ExpenseSplitConfigurationModel }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { isSingleMemberGroup, members, showPayerOptions, setShowPayerOptions, payerId, setPayerId, currentUserId, showSplitOptions, setShowSplitOptions, splitType, setSplitType, selectedParticipantIds, setSelectedParticipantIds, amountStr, selectedCurrency, exactAmounts, setExactAmounts, percentages, setPercentages } = model;
  return <>{/* Paid By */}
        {!isSingleMemberGroup && members.length > 1 && (
          <View style={styles.pickerSection}>
            {showPayerOptions ? (
              <>
                <View style={styles.pickerHeaderRow}>
                  <Text style={styles.label}>Paid By</Text>
                  <TouchableOpacity onPress={() => setShowPayerOptions(false)}>
                    <Text style={styles.collapseTextLink}>Done</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberPickerScroll}>
                  {members.map((m: any) => {
                    const isSelected = payerId === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.memberSelectItem,
                          isSelected && styles.memberSelectItemActive,
                        ]}
                        onPress={() => {
                          setPayerId(m.id);
                          setShowPayerOptions(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.memberSelectText,
                            isSelected && styles.memberSelectTextActive,
                          ]}
                        >
                          {m.id === currentUserId ? 'You' : m.name || 'Member'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            ) : (
              <TouchableOpacity style={styles.collapsedSelector} onPress={() => setShowPayerOptions(true)}>
                <Text style={styles.collapsedLabel}>Paid By</Text>
                <Text style={styles.collapsedValue}>
                  {payerId === currentUserId ? 'You' : (members.find((m: any) => m.id === payerId)?.name || 'Member')} ▾
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Split Method section */}
        {!isSingleMemberGroup && (
          <View style={styles.pickerSection}>
            {showSplitOptions ? (
              <>
                <View style={styles.pickerHeaderRow}>
                  <Text style={styles.label}>Split Method</Text>
                  <TouchableOpacity onPress={() => setShowSplitOptions(false)}>
                    <Text style={styles.collapseTextLink}>Done</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.splitRow}>
                  {['EQUAL', 'EXACT', 'PERCENTAGE'].map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.splitBtn,
                        splitType === type && styles.splitBtnActive,
                      ]}
                      onPress={() => setSplitType(type as SplitType)}
                    >
                      <Text
                        style={[
                          styles.splitText,
                          splitType === type && styles.splitTextActive,
                        ]}
                      >
                        {type}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* EQUAL split */}
                {splitType === 'EQUAL' && members.length > 1 && (
                  <View style={styles.methodSection}>
                    <Text style={styles.methodTitle}>Split Equally Among</Text>
                    <View style={styles.participantsContainer}>
                      {members.map((m: any) => {
                        const isSelected = selectedParticipantIds.includes(m.id);
                        const perPersonShare = isSelected && selectedParticipantIds.length > 0 
                          ? Math.round((parseFloat(amountStr || '0') * 100) / selectedParticipantIds.length) / 100
                          : 0;

                        return (
                          <TouchableOpacity
                            key={m.id}
                            style={[
                              styles.participantCheckboxItem,
                              isSelected && styles.participantCheckboxItemActive,
                            ]}
                            onPress={() => {
                              if (isSelected) {
                                if (selectedParticipantIds.length > 1) {
                                  setSelectedParticipantIds(selectedParticipantIds.filter((id: string) => id !== m.id));
                                }
                              } else {
                                setSelectedParticipantIds([...selectedParticipantIds, m.id]);
                              }
                            }}
                          >
                            <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                              {isSelected && <Text style={styles.checkboxCheck}>✓</Text>}
                            </View>
                            <Text style={styles.participantName}>
                              {m.id === currentUserId ? 'You' : m.name || 'Member'}
                            </Text>
                            {isSelected && perPersonShare > 0 && (
                              <Text style={styles.perPersonCost}>
                                {currencySymbol(selectedCurrency)}{perPersonShare.toFixed(2)}
                              </Text>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                {/* EXACT split */}
                {splitType === 'EXACT' && members.length > 1 && (
                  <View style={styles.methodSection}>
                    <Text style={styles.methodTitle}>Split by Exact Amounts</Text>
                    <View style={styles.methodSubSection}>
                      {members.map((m: any) => (
                        <View key={m.id} style={styles.memberAmountRow}>
                          <Text style={styles.memberLabel}>
                            {m.id === currentUserId ? 'You' : m.name || 'Member'}
                          </Text>
                          <View style={styles.memberInputContainer}>
                            <Text style={styles.currencySymbol}>{currencySymbol(selectedCurrency)}</Text>
                            <TextInput
                              style={styles.memberTextInput}
                              placeholder="0.00"
                              placeholderTextColor={theme.textMuted}
                              keyboardType="decimal-pad"
                              value={exactAmounts[m.id] || ''}
                              onChangeText={(text) => setExactAmounts({ ...exactAmounts, [m.id]: text })}
                            />
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* PERCENTAGE split */}
                {splitType === 'PERCENTAGE' && members.length > 1 && (
                  <View style={styles.methodSection}>
                    <Text style={styles.methodTitle}>Split by Percentages</Text>
                    <View style={styles.methodSubSection}>
                      {members.map((m: any) => (
                        <View key={m.id} style={styles.memberAmountRow}>
                          <Text style={styles.memberLabel}>
                            {m.id === currentUserId ? 'You' : m.name || 'Member'}
                          </Text>
                          <View style={styles.memberInputContainer}>
                            <TextInput
                              style={[styles.memberTextInput, { textAlign: 'right', marginRight: 4 }]}
                              placeholder="0"
                              placeholderTextColor={theme.textMuted}
                              keyboardType="numeric"
                              value={percentages[m.id] || ''}
                              onChangeText={(text) => setPercentages({ ...percentages, [m.id]: text })}
                            />
                            <Text style={styles.percentageSymbol}>%</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </>
            ) : (
              <TouchableOpacity style={styles.collapsedSelector} onPress={() => setShowSplitOptions(true)}>
                <Text style={styles.collapsedLabel}>Split Method</Text>
                <Text style={styles.collapsedValue}>
                  {splitType === 'EQUAL' ? 'Equally' : splitType === 'EXACT' ? 'Exact Amounts' : 'Percentages'} ▾
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}</>;
}
