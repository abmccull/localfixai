import React, { HTMLAttributes, ReactNode } from 'react';
import styled from '@emotion/styled';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: 'default' | 'outlined' | 'elevated';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const getPaddingValue = (padding: CardProps['padding'], theme: any) => {
  const paddingMap = {
    none: '0',
    sm: theme.spacing[4],
    md: theme.spacing[6],
    lg: theme.spacing[8],
  };
  return paddingMap[padding || 'md'];
};

const StyledCard = styled.div<{ variant: CardProps['variant']; padding: CardProps['padding'] }>`
  background-color: ${({ theme }) => theme.colors.white};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  padding: ${({ theme, padding }) => getPaddingValue(padding, theme)};
  transition: all ${({ theme }) => theme.transitions.base};

  ${({ theme, variant }) => {
    switch (variant) {
      case 'outlined':
        return `
          border: 1px solid ${theme.colors.neutral[300]};
          box-shadow: none;
        `;
      case 'elevated':
        return `
          border: 1px solid ${theme.colors.neutral[200]};
          box-shadow: ${theme.shadows.lg};

          &:hover {
            box-shadow: ${theme.shadows.xl};
          }
        `;
      default:
        return `
          border: 1px solid ${theme.colors.neutral[200]};
          box-shadow: ${theme.shadows.sm};
        `;
    }
  }}
`;

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  padding = 'md',
  ...props
}) => {
  return (
    <StyledCard variant={variant} padding={padding} {...props}>
      {children}
    </StyledCard>
  );
};

export const CardHeader = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing[4]};
  padding-bottom: ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.neutral[200]};
`;

export const CardTitle = styled.h3`
  font-size: ${({ theme }) => theme.typography.fontSize.xl};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
`;

export const CardDescription = styled.p`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[600]};
  margin-bottom: 0;
`;

export const CardContent = styled.div`
  /* Content area - no specific styles, just for semantic organization */
`;

export const CardFooter = styled.div`
  margin-top: ${({ theme }) => theme.spacing[4]};
  padding-top: ${({ theme }) => theme.spacing[4]};
  border-top: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[3]};
`;
