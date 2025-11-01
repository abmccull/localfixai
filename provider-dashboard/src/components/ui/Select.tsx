import React, { SelectHTMLAttributes, forwardRef, useId } from 'react';
import styled from '@emotion/styled';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options: SelectOption[];
  fullWidth?: boolean;
  placeholder?: string;
}

const SelectWrapper = styled.div<{ fullWidth: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  width: ${({ fullWidth }) => (fullWidth ? '100%' : 'auto')};
`;

const Label = styled.label`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.neutral[700]};
`;

const SelectContainer = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`;

const StyledSelect = styled.select<{ hasError: boolean }>`
  width: 100%;
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[10]}
    ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.typography.fontSize.base};
  font-family: ${({ theme }) => theme.typography.fontFamily.primary};
  color: ${({ theme }) => theme.colors.neutral[900]};
  background-color: ${({ theme }) => theme.colors.white};
  border: 1px solid
    ${({ theme, hasError }) => (hasError ? theme.colors.red[500] : theme.colors.neutral[300])};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  transition: all ${({ theme }) => theme.transitions.fast};
  cursor: pointer;
  appearance: none;

  &:hover:not(:disabled) {
    border-color: ${({ theme, hasError }) =>
      hasError ? theme.colors.red[600] : theme.colors.neutral[400]};
  }

  &:focus {
    outline: none;
    border-color: ${({ theme, hasError }) =>
      hasError ? theme.colors.red[500] : theme.colors.primary[600]};
    box-shadow: 0 0 0 3px
      ${({ theme, hasError }) =>
        hasError ? `${theme.colors.red[500]}20` : `${theme.colors.primary[600]}20`};
  }

  &:disabled {
    background-color: ${({ theme }) => theme.colors.neutral[100]};
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

const ChevronIcon = styled.span`
  position: absolute;
  right: 12px;
  display: flex;
  align-items: center;
  color: ${({ theme }) => theme.colors.neutral[500]};
  pointer-events: none;

  &::after {
    content: '';
    width: 0;
    height: 0;
    border-left: 5px solid transparent;
    border-right: 5px solid transparent;
    border-top: 5px solid currentColor;
  }
`;

const HelperText = styled.span<{ isError: boolean }>`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme, isError }) => (isError ? theme.colors.red[500] : theme.colors.neutral[600])};
`;

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      helperText,
      options,
      fullWidth = false,
      placeholder,
      id,
      className,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const selectId = id || `select-${generatedId}`;

    return (
      <SelectWrapper fullWidth={fullWidth} className={className}>
        {label && <Label htmlFor={selectId}>{label}</Label>}
        <SelectContainer>
          <StyledSelect
            ref={ref}
            id={selectId}
            hasError={!!error}
            aria-invalid={!!error}
            aria-describedby={
              error ? `${selectId}-error` : helperText ? `${selectId}-helper` : undefined
            }
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </StyledSelect>
          <ChevronIcon />
        </SelectContainer>
        {error && (
          <HelperText id={`${selectId}-error`} isError role="alert">
            {error}
          </HelperText>
        )}
        {helperText && !error && (
          <HelperText id={`${selectId}-helper`} isError={false}>
            {helperText}
          </HelperText>
        )}
      </SelectWrapper>
    );
  }
);

Select.displayName = 'Select';
