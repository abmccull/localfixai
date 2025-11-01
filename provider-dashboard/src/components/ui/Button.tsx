import React, { ButtonHTMLAttributes, ReactNode } from 'react';
import styled from '@emotion/styled';
import { Theme } from '@emotion/react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children: ReactNode;
}

const getVariantStyles = (theme: Theme, variant: ButtonVariant) => {
  const styles = {
    primary: `
      background-color: ${theme.colors.primary[600]};
      color: ${theme.colors.white};
      border: 1px solid ${theme.colors.primary[600]};

      &:hover:not(:disabled) {
        background-color: ${theme.colors.primary[700]};
        border-color: ${theme.colors.primary[700]};
      }

      &:active:not(:disabled) {
        background-color: ${theme.colors.primary[800]};
      }
    `,
    secondary: `
      background-color: ${theme.colors.white};
      color: ${theme.colors.neutral[900]};
      border: 1px solid ${theme.colors.neutral[300]};

      &:hover:not(:disabled) {
        background-color: ${theme.colors.neutral[50]};
        border-color: ${theme.colors.neutral[400]};
      }

      &:active:not(:disabled) {
        background-color: ${theme.colors.neutral[100]};
      }
    `,
    danger: `
      background-color: ${theme.colors.red[500]};
      color: ${theme.colors.white};
      border: 1px solid ${theme.colors.red[500]};

      &:hover:not(:disabled) {
        background-color: ${theme.colors.red[600]};
        border-color: ${theme.colors.red[600]};
      }

      &:active:not(:disabled) {
        background-color: ${theme.colors.red[700]};
      }
    `,
    ghost: `
      background-color: ${theme.colors.transparent};
      color: ${theme.colors.neutral[700]};
      border: 1px solid ${theme.colors.transparent};

      &:hover:not(:disabled) {
        background-color: ${theme.colors.neutral[100]};
      }

      &:active:not(:disabled) {
        background-color: ${theme.colors.neutral[200]};
      }
    `,
  };

  return styles[variant];
};

const getSizeStyles = (theme: Theme, size: ButtonSize) => {
  const styles = {
    sm: `
      padding: ${theme.spacing[2]} ${theme.spacing[3]};
      font-size: ${theme.typography.fontSize.sm};
      min-height: 32px;
    `,
    md: `
      padding: ${theme.spacing[3]} ${theme.spacing[4]};
      font-size: ${theme.typography.fontSize.base};
      min-height: 40px;
    `,
    lg: `
      padding: ${theme.spacing[4]} ${theme.spacing[6]};
      font-size: ${theme.typography.fontSize.lg};
      min-height: 48px;
    `,
  };

  return styles[size];
};

const StyledButton = styled.button<{
  variant: ButtonVariant;
  size: ButtonSize;
  fullWidth: boolean;
}>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  font-family: ${({ theme }) => theme.typography.fontFamily.primary};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  line-height: 1;
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  cursor: pointer;
  transition: all ${({ theme }) => theme.transitions.fast};
  width: ${({ fullWidth }) => (fullWidth ? '100%' : 'auto')};

  ${({ theme, variant }) => getVariantStyles(theme, variant)}
  ${({ theme, size }) => getSizeStyles(theme, size)}

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary[600]};
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const Spinner = styled.span`
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: ${({ theme }) => theme.borderRadius.full};
  animation: spin 0.6s linear infinite;
`;

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <StyledButton
        ref={ref}
        variant={variant}
        size={size}
        fullWidth={fullWidth}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && <Spinner />}
        {!isLoading && leftIcon && <span>{leftIcon}</span>}
        {children}
        {!isLoading && rightIcon && <span>{rightIcon}</span>}
      </StyledButton>
    );
  }
);

Button.displayName = 'Button';
