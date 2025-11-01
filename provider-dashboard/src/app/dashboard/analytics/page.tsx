'use client';

import React, { useState } from 'react';
import styled from '@emotion/styled';
import { format, subDays } from 'date-fns';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { ScoreCard } from '@/components/analytics/ScoreCard';
import { DateRangePicker } from '@/components/analytics/DateRangePicker';
import { FunnelBar } from '@/components/analytics/FunnelBar';
import { LeversPanel } from '@/components/analytics/LeversPanel';
import { SourcesTable } from '@/components/analytics/SourcesTable';
import ExceptionsList from '@/components/analytics/ExceptionsList';
import {
  useAnalyticsScorecard,
  useAnalyticsFunnel,
  useAnalyticsSources,
  useAnalyticsLevers,
  useAnalyticsExceptions,
} from '@/hooks/useAnalytics';
import { DateRangeFilter } from '@/services/analytics.service';

const PageHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: ${({ theme }) => theme.spacing[6]};
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const HeaderContent = styled.div`
  flex: 1;
  min-width: 250px;
`;

const Title = styled.h1`
  font-size: ${({ theme }) => theme.typography.fontSize['3xl']};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin: 0 0 ${({ theme }) => theme.spacing[2]} 0;
`;

const Subtitle = styled.p`
  font-size: ${({ theme }) => theme.typography.fontSize.base};
  color: ${({ theme }) => theme.colors.neutral[600]};
  margin: 0;
`;

const Actions = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  flex-wrap: wrap;
`;

const ContentSection = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing[8]};
`;

const SectionTitle = styled.h2`
  font-size: ${({ theme }) => theme.typography.fontSize['2xl']};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin: 0 0 ${({ theme }) => theme.spacing[5]} 0;
`;

const TwoColumnGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${({ theme }) => theme.spacing[6]};

  @media (max-width: ${({ theme }) => theme.breakpoints.desktop}) {
    grid-template-columns: 1fr;
  }
`;

const ErrorContainer = styled.div`
  background-color: ${({ theme }) => theme.colors.red[50]};
  border: 1px solid ${({ theme }) => theme.colors.red[200]};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  padding: ${({ theme }) => theme.spacing[6]};
  text-align: center;
  color: ${({ theme }) => theme.colors.red[700]};
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;

const ErrorTitle = styled.h3`
  font-size: ${({ theme }) => theme.typography.fontSize.lg};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  margin: 0 0 ${({ theme }) => theme.spacing[2]} 0;
`;

const ErrorMessage = styled.p`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  margin: 0;
`;

const RefreshButton = styled(Button)`
  margin-top: ${({ theme }) => theme.spacing[4]};
`;

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    startDate: format(subDays(new Date(), 28), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd'),
    compareEnabled: false,
  });

  // Fetch all analytics data using custom hooks
  const {
    data: scorecardData,
    isLoading: scorecardLoading,
    error: scorecardError,
    refetch: refetchScorecard,
  } = useAnalyticsScorecard(dateRange);

  const {
    data: funnelData,
    isLoading: funnelLoading,
    error: funnelError,
    refetch: refetchFunnel,
  } = useAnalyticsFunnel(dateRange);

  const {
    data: sourcesData,
    isLoading: sourcesLoading,
    error: sourcesError,
    refetch: refetchSources,
  } = useAnalyticsSources(dateRange);

  const {
    data: leversData,
    isLoading: leversLoading,
    error: leversError,
    refetch: refetchLevers,
  } = useAnalyticsLevers(dateRange);

  const {
    data: exceptionsData,
    isLoading: exceptionsLoading,
    error: exceptionsError,
    refetch: refetchExceptions,
  } = useAnalyticsExceptions(dateRange);

  const handleExport = async () => {
    // TODO: Implement export functionality
    console.log('Exporting analytics data...', {
      dateRange,
      scorecardData,
      funnelData,
      sourcesData,
      leversData,
      exceptionsData,
    });
    alert('Export functionality coming soon!');
  };

  const handleRefresh = () => {
    refetchScorecard();
    refetchFunnel();
    refetchSources();
    refetchLevers();
    refetchExceptions();
  };

  const hasError =
    scorecardError || funnelError || sourcesError || leversError || exceptionsError;

  return (
    <DashboardLayout pageTitle="Analytics">
      <PageHeader>
        <HeaderContent>
          <Title>Analytics Dashboard</Title>
          <Subtitle>
            Track your performance metrics and gain insights into your business
          </Subtitle>
        </HeaderContent>
        <Actions>
          <Button variant="secondary" onClick={handleRefresh}>
            Refresh Data
          </Button>
          <Button variant="primary" onClick={handleExport}>
            Export Report
          </Button>
        </Actions>
      </PageHeader>

      {hasError && (
        <ErrorContainer>
          <ErrorTitle>Error Loading Analytics</ErrorTitle>
          <ErrorMessage>
            There was a problem loading some analytics data. Please try refreshing the
            page.
          </ErrorMessage>
          <RefreshButton variant="primary" size="sm" onClick={handleRefresh}>
            Retry
          </RefreshButton>
        </ErrorContainer>
      )}

      <ContentSection>
        <DateRangePicker value={dateRange} onChange={setDateRange} />
      </ContentSection>

      <ContentSection>
        <SectionTitle>Key Metrics</SectionTitle>
        <ScoreCard metrics={scorecardData || []} isLoading={scorecardLoading} />
      </ContentSection>

      <ContentSection>
        <FunnelBar stages={funnelData || []} isLoading={funnelLoading} />
      </ContentSection>

      <ContentSection>
        <TwoColumnGrid>
          <div>
            <LeversPanel levers={leversData || []} isLoading={leversLoading} />
          </div>
          <div>
            <ExceptionsList
              exceptions={exceptionsData || []}
              isLoading={exceptionsLoading}
            />
          </div>
        </TwoColumnGrid>
      </ContentSection>

      <ContentSection>
        <SourcesTable sources={sourcesData || []} isLoading={sourcesLoading} />
      </ContentSection>
    </DashboardLayout>
  );
}
