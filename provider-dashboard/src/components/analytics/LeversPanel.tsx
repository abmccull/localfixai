import React from 'react';
import styled from '@emotion/styled';
import { OperationalLever } from '@/services/analytics.service';

interface LeversPanelProps {
  levers: OperationalLever[];
  isLoading?: boolean;
}

const Container = styled.div`
  background-color: ${({ theme }) => theme.colors.white};
  border: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  padding: ${({ theme }) => theme.spacing[6]};
  box-shadow: ${({ theme }) => theme.shadows.sm};
`;

const Header = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;

const Title = styled.h3`
  font-size: ${({ theme }) => theme.typography.fontSize.xl};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin: 0 0 ${({ theme }) => theme.spacing[1]} 0;
`;

const Subtitle = styled.p`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[600]};
  margin: 0;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};
`;

const LeverCard = styled.div<{ status: 'good' | 'warning' | 'danger' }>`
  display: flex;
  flex-direction: column;
  padding: ${({ theme }) => theme.spacing[5]};
  background-color: ${({ theme }) => theme.colors.white};
  border: 2px solid
    ${({ theme, status }) => {
      switch (status) {
        case 'good':
          return theme.colors.green[200];
        case 'warning':
          return theme.colors.yellow[200];
        case 'danger':
          return theme.colors.red[200];
        default:
          return theme.colors.neutral[200];
      }
    }};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  transition: all ${({ theme }) => theme.transitions.base};

  &:hover {
    box-shadow: ${({ theme }) => theme.shadows.md};
    transform: translateY(-2px);
  }
`;

const LeverHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: ${({ theme }) => theme.spacing[3]};
`;

const MetricName = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.neutral[700]};
  line-height: ${({ theme }) => theme.typography.lineHeight.tight};
`;

const StatusBadge = styled.div<{ status: 'good' | 'warning' | 'danger' }>`
  width: 12px;
  height: 12px;
  border-radius: ${({ theme }) => theme.borderRadius.full};
  background-color: ${({ theme, status }) => {
    switch (status) {
      case 'good':
        return theme.colors.green[500];
      case 'warning':
        return theme.colors.yellow[500];
      case 'danger':
        return theme.colors.red[500];
      default:
        return theme.colors.neutral[500];
    }
  }};
  flex-shrink: 0;
`;

const ValueContainer = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => theme.spacing[2]};
  margin-bottom: ${({ theme }) => theme.spacing[2]};
`;

const Value = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize['2xl']};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
  color: ${({ theme }) => theme.colors.neutral[900]};
`;

const TargetLabel = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  color: ${({ theme }) => theme.colors.neutral[500]};
`;

const Target = styled.span`
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[700]};
`;

const ProgressBar = styled.div`
  width: 100%;
  height: 6px;
  background-color: ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.full};
  overflow: hidden;
  margin-top: ${({ theme }) => theme.spacing[3]};
`;

const ProgressFill = styled.div<{ status: 'good' | 'warning' | 'danger'; percentage: number }>`
  height: 100%;
  width: ${({ percentage }) => Math.min(percentage, 100)}%;
  background-color: ${({ theme, status }) => {
    switch (status) {
      case 'good':
        return theme.colors.green[500];
      case 'warning':
        return theme.colors.yellow[500];
      case 'danger':
        return theme.colors.red[500];
      default:
        return theme.colors.neutral[500];
    }
  }};
  border-radius: ${({ theme }) => theme.borderRadius.full};
  transition: width ${({ theme }) => theme.transitions.base};
`;

const SkeletonContainer = styled(Container)`
  position: relative;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent);
    animation: shimmer 1.5s infinite;
  }

  @keyframes shimmer {
    0% {
      transform: translateX(-100%);
    }
    100% {
      transform: translateX(100%);
    }
  }
`;

const SkeletonLine = styled.div<{ width?: string; height?: string }>`
  background-color: ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.base};
  width: ${({ width }) => width || '100%'};
  height: ${({ height }) => height || '20px'};
  margin-bottom: ${({ theme }) => theme.spacing[2]};
`;

const SkeletonCard = styled.div`
  padding: ${({ theme }) => theme.spacing[5]};
  background-color: ${({ theme }) => theme.colors.neutral[50]};
  border: 2px solid ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.md};
`;

const EmptyState = styled.div`
  text-align: center;
  padding: ${({ theme }) => theme.spacing[8]};
  color: ${({ theme }) => theme.colors.neutral[500]};
`;

// Helper function to calculate progress percentage
const calculateProgress = (value: string | number, target: string | number): number => {
  // Simple parsing for numeric values
  const numValue = typeof value === 'string' ? parseFloat(value.replace(/[^0-9.]/g, '')) : value;
  const numTarget =
    typeof target === 'string' ? parseFloat(target.replace(/[^0-9.]/g, '')) : target;

  if (isNaN(numValue) || isNaN(numTarget) || numTarget === 0) {
    return 75; // Default percentage if parsing fails
  }

  // Check if target is a "greater than" or "less than" target
  const targetStr = target.toString();
  if (targetStr.startsWith('>')) {
    return Math.min((numValue / numTarget) * 100, 100);
  } else if (targetStr.startsWith('<')) {
    return Math.min((numTarget / numValue) * 100, 100);
  }

  return Math.min((numValue / numTarget) * 100, 100);
};

const LoadingSkeleton: React.FC = () => (
  <SkeletonContainer>
    <SkeletonLine width="40%" height="24px" />
    <SkeletonLine width="60%" height="16px" />
    <div style={{ marginTop: '32px' }}>
      <Grid>
        {Array.from({ length: 6 }).map((_, index) => (
          <SkeletonCard key={index}>
            <SkeletonLine width="80%" height="16px" />
            <SkeletonLine width="50%" height="32px" />
            <SkeletonLine width="40%" height="14px" />
            <SkeletonLine width="100%" height="6px" />
          </SkeletonCard>
        ))}
      </Grid>
    </div>
  </SkeletonContainer>
);

export const LeversPanel: React.FC<LeversPanelProps> = ({ levers, isLoading }) => {
  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!levers || levers.length === 0) {
    return (
      <Container>
        <EmptyState>
          <p>No operational metrics available</p>
        </EmptyState>
      </Container>
    );
  }

  return (
    <Container>
      <Header>
        <Title>Operational Levers</Title>
        <Subtitle>Key metrics that drive your business performance</Subtitle>
      </Header>

      <Grid>
        {levers.map((lever) => {
          const progress = calculateProgress(lever.value, lever.target);

          return (
            <LeverCard key={lever.id} status={lever.status}>
              <LeverHeader>
                <MetricName>{lever.metric}</MetricName>
                <StatusBadge status={lever.status} />
              </LeverHeader>

              <ValueContainer>
                <Value>{lever.value}</Value>
              </ValueContainer>

              <TargetLabel>
                Target: <Target>{lever.target}</Target>
              </TargetLabel>

              <ProgressBar>
                <ProgressFill status={lever.status} percentage={progress} />
              </ProgressBar>
            </LeverCard>
          );
        })}
      </Grid>
    </Container>
  );
};

export default LeversPanel;
