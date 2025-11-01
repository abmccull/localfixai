import { useQuery } from '@tanstack/react-query';
import { AnalyticsService, DateRangeFilter } from '@/services/analytics.service';

// New Analytics Hooks for Dashboard Components

export const useAnalyticsScorecard = (dateRange: DateRangeFilter) => {
  return useQuery({
    queryKey: ['analytics', 'scorecard', dateRange],
    queryFn: () => AnalyticsService.getScorecardMetrics(dateRange),
    staleTime: 60000, // 1 minute
    refetchInterval: 2 * 60 * 1000, // Refetch every 2 minutes
  });
};

export const useAnalyticsFunnel = (dateRange: DateRangeFilter) => {
  return useQuery({
    queryKey: ['analytics', 'funnel', dateRange],
    queryFn: () => AnalyticsService.getFunnelData(dateRange),
    staleTime: 60000,
  });
};

export const useAnalyticsSources = (dateRange: DateRangeFilter) => {
  return useQuery({
    queryKey: ['analytics', 'sources', dateRange],
    queryFn: () => AnalyticsService.getLeadSources(dateRange),
    staleTime: 60000,
  });
};

export const useAnalyticsLevers = (dateRange: DateRangeFilter) => {
  return useQuery({
    queryKey: ['analytics', 'levers', dateRange],
    queryFn: () => AnalyticsService.getOperationalLevers(dateRange),
    staleTime: 60000,
  });
};

export const useAnalyticsExceptions = (dateRange: DateRangeFilter) => {
  return useQuery({
    queryKey: ['analytics', 'exceptions', dateRange],
    queryFn: () => AnalyticsService.getExceptions(dateRange),
    staleTime: 30000, // 30 seconds - more frequent for alerts
    refetchInterval: 60 * 1000, // Refetch every minute
  });
};

export const useAnalyticsDashboard = (dateRange: DateRangeFilter) => {
  return useQuery({
    queryKey: ['analytics', 'dashboard-complete', dateRange],
    queryFn: () => AnalyticsService.getDashboardData(dateRange),
    staleTime: 60000,
    refetchInterval: 2 * 60 * 1000,
  });
};
