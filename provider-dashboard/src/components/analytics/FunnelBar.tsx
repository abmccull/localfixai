import React from 'react';
import styled from '@emotion/styled';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { FunnelStage } from '@/services/analytics.service';

interface FunnelBarProps {
  stages: FunnelStage[];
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

const ChartContainer = styled.div`
  height: 400px;
  width: 100%;
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;

const StagesGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};
`;

const StageCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[4]};
  background-color: ${({ theme }) => theme.colors.neutral[50]};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  border: 1px solid ${({ theme }) => theme.colors.neutral[200]};
`;

const StageLabel = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.neutral[600]};
`;

const StageValue = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize['2xl']};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
  color: ${({ theme }) => theme.colors.neutral[900]};
`;

const StageMetrics = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  color: ${({ theme }) => theme.colors.neutral[500]};
`;

const ConversionRate = styled.span<{ rate: number }>`
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme, rate }) =>
    rate >= 50
      ? theme.colors.green[600]
      : rate >= 30
      ? theme.colors.yellow[600]
      : theme.colors.red[600]};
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

const COLORS = ['#2D6AE3', '#5C97F7', '#85B1F9', '#ADCBFB', '#D6E5FD', '#EBF2FE'];

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div
        style={{
          backgroundColor: 'white',
          padding: '12px',
          border: '1px solid #E5E7EB',
          borderRadius: '8px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        }}
      >
        <p style={{ margin: '0 0 8px 0', fontWeight: 600 }}>{data.label}</p>
        <p style={{ margin: '0 0 4px 0', fontSize: '14px' }}>
          Count: <strong>{data.value.toLocaleString()}</strong>
        </p>
        <p style={{ margin: '0 0 4px 0', fontSize: '14px' }}>
          Percentage: <strong>{data.percentage}%</strong>
        </p>
        {data.conversionRate && (
          <p style={{ margin: '0', fontSize: '14px' }}>
            Conversion: <strong>{data.conversionRate}%</strong>
          </p>
        )}
      </div>
    );
  }
  return null;
};

const LoadingSkeleton: React.FC = () => (
  <SkeletonContainer>
    <SkeletonLine width="40%" height="24px" />
    <SkeletonLine width="60%" height="16px" />
    <div style={{ marginTop: '32px' }}>
      <SkeletonLine width="100%" height="400px" />
    </div>
  </SkeletonContainer>
);

export const FunnelBar: React.FC<FunnelBarProps> = ({ stages, isLoading }) => {
  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!stages || stages.length === 0) {
    return (
      <Container>
        <EmptyState>
          <p>No funnel data available</p>
        </EmptyState>
      </Container>
    );
  }

  return (
    <Container>
      <Header>
        <Title>Conversion Funnel</Title>
        <Subtitle>Track your customer journey from impression to conversion</Subtitle>
      </Header>

      <ChartContainer>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={stages}
            layout="vertical"
            margin={{ top: 5, right: 30, left: 80, bottom: 5 }}
          >
            <XAxis type="number" />
            <YAxis dataKey="label" type="category" width={80} />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0, 0, 0, 0.05)' }} />
            <Bar dataKey="value" radius={[0, 8, 8, 0]}>
              {stages.map((_entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartContainer>

      <StagesGrid>
        {stages.map((stage, index) => (
          <StageCard key={stage.id}>
            <StageLabel>{stage.label}</StageLabel>
            <StageValue>{stage.value.toLocaleString()}</StageValue>
            <StageMetrics>
              <div>{stage.percentage}% of total</div>
              {index > 0 && stage.conversionRate && (
                <div>
                  <ConversionRate rate={stage.conversionRate}>
                    {stage.conversionRate}%
                  </ConversionRate>{' '}
                  from previous
                </div>
              )}
            </StageMetrics>
          </StageCard>
        ))}
      </StagesGrid>
    </Container>
  );
};

export default FunnelBar;
