import React from 'react';
import styled from '@emotion/styled';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { ScorecardMetric } from '@/services/analytics.service';

interface ScoreCardProps {
  metrics: ScorecardMetric[];
  isLoading?: boolean;
}

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: ${({ theme }) => theme.spacing[6]};
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;

const Card = styled.div`
  background-color: ${({ theme }) => theme.colors.white};
  border: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  padding: ${({ theme }) => theme.spacing[6]};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  transition: all ${({ theme }) => theme.transitions.base};

  &:hover {
    box-shadow: ${({ theme }) => theme.shadows.md};
  }
`;

const CardHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: ${({ theme }) => theme.spacing[4]};
`;

const Title = styled.h3`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.neutral[600]};
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const Value = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize['3xl']};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin-bottom: ${({ theme }) => theme.spacing[2]};
`;

const TrendContainer = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};
`;

const Trend = styled.span<{ isPositive: boolean }>`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme, isPositive }) =>
    isPositive ? theme.colors.green[600] : theme.colors.red[600]};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};

  &::before {
    content: '${({ isPositive }) => (isPositive ? '▲' : '▼')}';
    font-size: ${({ theme }) => theme.typography.fontSize.base};
  }
`;

const TrendLabel = styled.span`
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  color: ${({ theme }) => theme.colors.neutral[500]};
`;

const SparklineContainer = styled.div`
  height: 40px;
  margin-top: ${({ theme }) => theme.spacing[3]};
`;

const SkeletonCard = styled(Card)`
  position: relative;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.5),
      transparent
    );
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

const EmptyState = styled.div`
  text-align: center;
  padding: ${({ theme }) => theme.spacing[8]};
  color: ${({ theme }) => theme.colors.neutral[500]};
`;

const LoadingSkeleton: React.FC = () => (
  <>
    {Array.from({ length: 6 }).map((_, index) => (
      <SkeletonCard key={index}>
        <SkeletonLine width="60%" height="14px" />
        <SkeletonLine width="80%" height="36px" />
        <SkeletonLine width="40%" height="16px" />
        <SkeletonLine width="100%" height="40px" />
      </SkeletonCard>
    ))}
  </>
);

export const ScoreCard: React.FC<ScoreCardProps> = ({ metrics, isLoading }) => {
  if (isLoading) {
    return (
      <Grid>
        <LoadingSkeleton />
      </Grid>
    );
  }

  if (!metrics || metrics.length === 0) {
    return (
      <EmptyState>
        <p>No metrics available</p>
      </EmptyState>
    );
  }

  return (
    <Grid>
      {metrics.map((metric) => (
        <Card key={metric.id}>
          <CardHeader>
            <Title>{metric.title}</Title>
          </CardHeader>
          <Value>{metric.value}</Value>
          <TrendContainer>
            <Trend isPositive={metric.trend > 0}>
              {Math.abs(metric.trend)}%
            </Trend>
            <TrendLabel>{metric.trendLabel}</TrendLabel>
          </TrendContainer>
          {metric.sparklineData && metric.sparklineData.length > 0 && (
            <SparklineContainer>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metric.sparklineData}>
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={metric.trend > 0 ? '#10B981' : '#EF4444'}
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </SparklineContainer>
          )}
        </Card>
      ))}
    </Grid>
  );
};

export default ScoreCard;
