import React, { useState, useMemo } from 'react';
import styled from '@emotion/styled';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { LeadSource } from '@/services/analytics.service';

interface SourcesTableProps {
  sources: LeadSource[];
  isLoading?: boolean;
}

type SortKey = 'source' | 'leads' | 'conversions' | 'revenue' | 'conversionRate';
type SortDirection = 'asc' | 'desc';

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

const TableWrapper = styled.div`
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
`;

const Thead = styled.thead`
  background-color: ${({ theme }) => theme.colors.neutral[50]};
  border-bottom: 2px solid ${({ theme }) => theme.colors.neutral[200]};
`;

const Th = styled.th<{ sortable?: boolean }>`
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  text-align: left;
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[700]};
  text-transform: uppercase;
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  letter-spacing: 0.5px;
  cursor: ${({ sortable }) => (sortable ? 'pointer' : 'default')};
  user-select: none;
  white-space: nowrap;

  &:hover {
    background-color: ${({ theme, sortable }) =>
      sortable ? theme.colors.neutral[100] : 'transparent'};
  }
`;

const SortIndicator = styled.span<{ active: boolean; direction?: SortDirection }>`
  display: inline-block;
  margin-left: ${({ theme }) => theme.spacing[1]};
  opacity: ${({ active }) => (active ? 1 : 0.3)};
  transition: all ${({ theme }) => theme.transitions.fast};

  &::after {
    content: '${({ direction }) => (direction === 'asc' ? '↑' : '↓')}';
  }
`;

const Tbody = styled.tbody``;

const Tr = styled.tr`
  border-bottom: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  transition: background-color ${({ theme }) => theme.transitions.fast};

  &:hover {
    background-color: ${({ theme }) => theme.colors.neutral[50]};
  }

  &:last-child {
    border-bottom: none;
  }
`;

const Td = styled.td`
  padding: ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.neutral[900]};
  vertical-align: middle;
`;

const SourceName = styled.div`
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.neutral[900]};
`;

const NumericValue = styled.div`
  font-variant-numeric: tabular-nums;
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
`;

const ConversionRate = styled.div<{ rate: number }>`
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme, rate }) =>
    rate >= 50
      ? theme.colors.green[600]
      : rate >= 35
      ? theme.colors.yellow[600]
      : theme.colors.red[600]};
`;

const SparklineCell = styled.div`
  width: 100px;
  height: 40px;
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

const LoadingSkeleton: React.FC = () => (
  <SkeletonContainer>
    <SkeletonLine width="40%" height="24px" />
    <SkeletonLine width="60%" height="16px" />
    <div style={{ marginTop: '32px' }}>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} style={{ marginBottom: '16px' }}>
          <SkeletonLine width="100%" height="60px" />
        </div>
      ))}
    </div>
  </SkeletonContainer>
);

export const SourcesTable: React.FC<SourcesTableProps> = ({ sources, isLoading }) => {
  const [sortKey, setSortKey] = useState<SortKey>('leads');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('desc');
    }
  };

  const sortedSources = useMemo(() => {
    if (!sources) return [];

    return [...sources].sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortKey) {
        case 'source':
          aValue = a.source;
          bValue = b.source;
          break;
        case 'leads':
          aValue = a.leads;
          bValue = b.leads;
          break;
        case 'conversions':
          aValue = a.conversions;
          bValue = b.conversions;
          break;
        case 'revenue':
          aValue = a.revenue;
          bValue = b.revenue;
          break;
        case 'conversionRate':
          aValue = a.conversionRate;
          bValue = b.conversionRate;
          break;
        default:
          aValue = 0;
          bValue = 0;
      }

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortDirection === 'asc'
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      return sortDirection === 'asc'
        ? (aValue as number) - (bValue as number)
        : (bValue as number) - (aValue as number);
    });
  }, [sources, sortKey, sortDirection]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!sources || sources.length === 0) {
    return (
      <Container>
        <EmptyState>
          <p>No lead sources available</p>
        </EmptyState>
      </Container>
    );
  }

  return (
    <Container>
      <Header>
        <Title>Lead Sources Performance</Title>
        <Subtitle>Compare performance across different acquisition channels</Subtitle>
      </Header>

      <TableWrapper>
        <Table>
          <Thead>
            <tr>
              <Th sortable onClick={() => handleSort('source')}>
                Source
                <SortIndicator
                  active={sortKey === 'source'}
                  direction={sortDirection}
                />
              </Th>
              <Th sortable onClick={() => handleSort('leads')}>
                Leads
                <SortIndicator
                  active={sortKey === 'leads'}
                  direction={sortDirection}
                />
              </Th>
              <Th sortable onClick={() => handleSort('conversions')}>
                Conversions
                <SortIndicator
                  active={sortKey === 'conversions'}
                  direction={sortDirection}
                />
              </Th>
              <Th sortable onClick={() => handleSort('conversionRate')}>
                Conv. Rate
                <SortIndicator
                  active={sortKey === 'conversionRate'}
                  direction={sortDirection}
                />
              </Th>
              <Th sortable onClick={() => handleSort('revenue')}>
                Revenue
                <SortIndicator
                  active={sortKey === 'revenue'}
                  direction={sortDirection}
                />
              </Th>
              <Th>Trend</Th>
            </tr>
          </Thead>
          <Tbody>
            {sortedSources.map((source) => (
              <Tr key={source.id}>
                <Td>
                  <SourceName>{source.source}</SourceName>
                </Td>
                <Td>
                  <NumericValue>{source.leads.toLocaleString()}</NumericValue>
                </Td>
                <Td>
                  <NumericValue>{source.conversions.toLocaleString()}</NumericValue>
                </Td>
                <Td>
                  <ConversionRate rate={source.conversionRate}>
                    {source.conversionRate.toFixed(1)}%
                  </ConversionRate>
                </Td>
                <Td>
                  <NumericValue>
                    ${source.revenue.toLocaleString()}
                  </NumericValue>
                </Td>
                <Td>
                  <SparklineCell>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={source.sparklineData}>
                        <Line
                          type="monotone"
                          dataKey="value"
                          stroke="#2D6AE3"
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </SparklineCell>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </TableWrapper>
    </Container>
  );
};

export default SourcesTable;
