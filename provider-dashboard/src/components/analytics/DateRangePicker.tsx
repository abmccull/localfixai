import React, { useState } from 'react';
import styled from '@emotion/styled';
import { format, subDays, startOfYear } from 'date-fns';
import { DateRangeFilter } from '@/services/analytics.service';

interface DateRangePickerProps {
  value: DateRangeFilter;
  onChange: (value: DateRangeFilter) => void;
}

type PresetKey = '7d' | '28d' | '90d' | 'ytd';

interface Preset {
  label: string;
  value: PresetKey;
  getDates: () => { startDate: string; endDate: string };
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
  background-color: ${({ theme }) => theme.colors.white};
  border: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  padding: ${({ theme }) => theme.spacing[4]};
  box-shadow: ${({ theme }) => theme.shadows.sm};
`;

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const PresetsContainer = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  flex-wrap: wrap;
`;

const PresetButton = styled.button<{ isActive: boolean }>`
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  border: 1px solid ${({ theme, isActive }) =>
    isActive ? theme.colors.primary[600] : theme.colors.neutral[300]};
  background-color: ${({ theme, isActive }) =>
    isActive ? theme.colors.primary[600] : theme.colors.white};
  color: ${({ theme, isActive }) =>
    isActive ? theme.colors.white : theme.colors.neutral[700]};
  cursor: pointer;
  transition: all ${({ theme }) => theme.transitions.fast};

  &:hover {
    background-color: ${({ theme, isActive }) =>
      isActive ? theme.colors.primary[700] : theme.colors.neutral[50]};
    border-color: ${({ theme, isActive }) =>
      isActive ? theme.colors.primary[700] : theme.colors.neutral[400]};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary[600]};
    outline-offset: 2px;
  }
`;

const CustomRangeContainer = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  align-items: center;
  flex-wrap: wrap;
`;

const DateInputGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
`;

const Label = styled.label`
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.neutral[600]};
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const DateInput = styled.input`
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[3]};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  border: 1px solid ${({ theme }) => theme.colors.neutral[300]};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  background-color: ${({ theme }) => theme.colors.white};
  color: ${({ theme }) => theme.colors.neutral[900]};
  transition: all ${({ theme }) => theme.transitions.fast};

  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.primary[600]};
    box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.primary[100]};
  }

  &:hover {
    border-color: ${({ theme }) => theme.colors.neutral[400]};
  }
`;

const CompareToggleContainer = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding-top: ${({ theme }) => theme.spacing[2]};
  border-top: 1px solid ${({ theme }) => theme.colors.neutral[200]};
`;

const CheckboxLabel = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[700]};
  cursor: pointer;
  user-select: none;
`;

const Checkbox = styled.input`
  width: 16px;
  height: 16px;
  cursor: pointer;
`;

const CompareRangeInputs = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[2]};
  padding-left: ${({ theme }) => theme.spacing[6]};
`;

const presets: Preset[] = [
  {
    label: 'Last 7 Days',
    value: '7d',
    getDates: () => ({
      startDate: format(subDays(new Date(), 7), 'yyyy-MM-dd'),
      endDate: format(new Date(), 'yyyy-MM-dd'),
    }),
  },
  {
    label: 'Last 28 Days',
    value: '28d',
    getDates: () => ({
      startDate: format(subDays(new Date(), 28), 'yyyy-MM-dd'),
      endDate: format(new Date(), 'yyyy-MM-dd'),
    }),
  },
  {
    label: 'Last 90 Days',
    value: '90d',
    getDates: () => ({
      startDate: format(subDays(new Date(), 90), 'yyyy-MM-dd'),
      endDate: format(new Date(), 'yyyy-MM-dd'),
    }),
  },
  {
    label: 'Year to Date',
    value: 'ytd',
    getDates: () => ({
      startDate: format(startOfYear(new Date()), 'yyyy-MM-dd'),
      endDate: format(new Date(), 'yyyy-MM-dd'),
    }),
  },
];

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  value,
  onChange,
}) => {
  const [activePreset, setActivePreset] = useState<PresetKey | null>('28d');

  const handlePresetClick = (preset: Preset) => {
    const dates = preset.getDates();
    setActivePreset(preset.value);
    onChange({
      ...value,
      ...dates,
    });
  };

  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setActivePreset(null);
    onChange({
      ...value,
      startDate: e.target.value,
    });
  };

  const handleEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setActivePreset(null);
    onChange({
      ...value,
      endDate: e.target.value,
    });
  };

  const handleCompareToggle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const compareEnabled = e.target.checked;
    if (compareEnabled) {
      // Calculate compare dates based on the current range length
      const currentStartDate = new Date(value.startDate);
      const currentEndDate = new Date(value.endDate);
      const rangeDays = Math.ceil(
        (currentEndDate.getTime() - currentStartDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      const compareEndDate = subDays(currentStartDate, 1);
      const compareStartDate = subDays(compareEndDate, rangeDays);

      onChange({
        ...value,
        compareEnabled: true,
        compareStartDate: format(compareStartDate, 'yyyy-MM-dd'),
        compareEndDate: format(compareEndDate, 'yyyy-MM-dd'),
      });
    } else {
      onChange({
        ...value,
        compareEnabled: false,
        compareStartDate: undefined,
        compareEndDate: undefined,
      });
    }
  };

  const handleCompareStartDateChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    onChange({
      ...value,
      compareStartDate: e.target.value,
    });
  };

  const handleCompareEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({
      ...value,
      compareEndDate: e.target.value,
    });
  };

  return (
    <Container>
      <Header>
        <PresetsContainer>
          {presets.map((preset) => (
            <PresetButton
              key={preset.value}
              isActive={activePreset === preset.value}
              onClick={() => handlePresetClick(preset)}
            >
              {preset.label}
            </PresetButton>
          ))}
        </PresetsContainer>

        <CustomRangeContainer>
          <DateInputGroup>
            <Label>From</Label>
            <DateInput
              type="date"
              value={value.startDate}
              onChange={handleStartDateChange}
              max={value.endDate}
            />
          </DateInputGroup>
          <DateInputGroup>
            <Label>To</Label>
            <DateInput
              type="date"
              value={value.endDate}
              onChange={handleEndDateChange}
              min={value.startDate}
              max={format(new Date(), 'yyyy-MM-dd')}
            />
          </DateInputGroup>
        </CustomRangeContainer>
      </Header>

      <CompareToggleContainer>
        <CheckboxLabel>
          <Checkbox
            type="checkbox"
            checked={value.compareEnabled || false}
            onChange={handleCompareToggle}
          />
          Compare to previous period
        </CheckboxLabel>
      </CompareToggleContainer>

      {value.compareEnabled && (
        <CompareRangeInputs>
          <DateInputGroup>
            <Label>Compare From</Label>
            <DateInput
              type="date"
              value={value.compareStartDate || ''}
              onChange={handleCompareStartDateChange}
              max={value.compareEndDate}
            />
          </DateInputGroup>
          <DateInputGroup>
            <Label>Compare To</Label>
            <DateInput
              type="date"
              value={value.compareEndDate || ''}
              onChange={handleCompareEndDateChange}
              min={value.compareStartDate}
            />
          </DateInputGroup>
        </CompareRangeInputs>
      )}
    </Container>
  );
};

export default DateRangePicker;
