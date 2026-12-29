import { format, subDays } from 'date-fns';
import { apiService } from './api';
import { authService } from './auth.service';

export interface ScorecardMetric {
  id: string;
  title: string;
  value: string | number;
  trend: number;
  trendLabel: string;
  sparklineData?: Array<{ date: string; value: number }>;
}

export interface FunnelStage {
  id: string;
  label: string;
  value: number;
  percentage: number;
  conversionRate?: number;
}

export interface LeadSource {
  id: string;
  source: string;
  leads: number;
  conversions: number;
  revenue: number;
  conversionRate: number;
  sparklineData: Array<{ date: string; value: number }>;
}

export interface OperationalLever {
  id: string;
  metric: string;
  value: string | number;
  target: string | number;
  status: 'good' | 'warning' | 'danger';
}

export interface Exception {
  id: string;
  type: 'warning' | 'error' | 'info';
  title: string;
  description: string;
  timestamp: string;
  actionLabel?: string;
  actionUrl?: string;
}

export interface DateRangeFilter {
  startDate: string;
  endDate: string;
  compareEnabled?: boolean;
  compareStartDate?: string;
  compareEndDate?: string;
}

// Backend response types
interface BackendScorecardResponse {
  status: 'success';
  data: {
    booked_job_revenue: number;
    cpbj: number;
    lead_to_booked_pct: number;
    speed_to_lead_p50: number;
    contact_rate: number;
    win_rate: number;
  };
}

interface BackendFunnelResponse {
  status: 'success';
  data: {
    qualified_leads: number;
    contacted_leads: number;
    booked_count: number;
    won_jobs: number;
    qualified_to_contacted_rate: number;
    contacted_to_booked_rate: number;
    booked_to_won_rate: number;
    overall_conversion_rate: number;
  };
}

interface BackendSourceResponse {
  status: 'success';
  data: Array<{
    channel: string;
    campaign: string | null;
    cpql: number;
    cpbj: number;
    revenue: number;
    jobs_won: number;
    trend: number;
  }>;
  pagination: {
    total: number;
    limit: number;
  };
}

interface BackendExceptionResponse {
  status: 'success';
  data: Array<{
    type: 'slow_response' | 'win_rate_drop' | 'high_spam';
    severity: 'critical' | 'high' | 'medium';
    message: string;
    count: number;
    metadata?: Record<string, any>;
  }>;
  meta: {
    count: number;
    critical_count: number;
    high_count: number;
    medium_count: number;
  };
}

// Helper functions
const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

const formatPercentage = (value: number): string => {
  return `${value.toFixed(1)}%`;
};

const formatHours = (minutes: number): string => {
  if (minutes < 60) {
    return `${Math.round(minutes)}m`;
  }
  const hours = minutes / 60;
  return `${hours.toFixed(1)}h`;
};

const generateSparklineData = (
  days: number,
  min: number,
  max: number
): Array<{ date: string; value: number }> => {
  return Array.from({ length: days }, (_, i) => ({
    date: format(subDays(new Date(), days - i - 1), 'yyyy-MM-dd'),
    value: Math.floor(Math.random() * (max - min + 1)) + min,
  }));
};

const getAccountId = (): string | null => {
  const user = authService.getStoredUser();
  return user?.providerOrgId || user?.provider_org_id || null;
};

// Analytics Service
export class AnalyticsService {
  // Scorecard Metrics
  static async getScorecardMetrics(dateRange: DateRangeFilter): Promise<ScorecardMetric[]> {
    const accountId = getAccountId();
    if (!accountId) {
      throw new Error('User not authenticated');
    }

    try {
      const response = await apiService.get<BackendScorecardResponse>('/analytics/scorecard', {
        params: {
          account_id: accountId,
          from_date: dateRange.startDate,
          to_date: dateRange.endDate,
        },
      });

      const data = response.data.data;

      // Transform backend data to frontend format
      return [
        {
          id: 'revenue',
          title: 'Booked Revenue',
          value: formatCurrency(data.booked_job_revenue),
          trend: 0, // TODO: Calculate trend when compare period is available
          trendLabel: 'vs last period',
          sparklineData: generateSparklineData(30, 1000, 3000),
        },
        {
          id: 'cpbj',
          title: 'Cost Per Booked Job',
          value: formatCurrency(data.cpbj),
          trend: 0,
          trendLabel: 'vs last period',
          sparklineData: generateSparklineData(30, 50, 150),
        },
        {
          id: 'conversion-rate',
          title: 'Lead to Booked %',
          value: formatPercentage(data.lead_to_booked_pct),
          trend: 0,
          trendLabel: 'vs last period',
          sparklineData: generateSparklineData(30, 20, 50),
        },
        {
          id: 'speed-to-lead',
          title: 'Speed to Lead (Median)',
          value: formatHours(data.speed_to_lead_p50),
          trend: 0,
          trendLabel: 'vs last period',
          sparklineData: generateSparklineData(30, 10, 180),
        },
        {
          id: 'contact-rate',
          title: 'Contact Rate',
          value: formatPercentage(data.contact_rate),
          trend: 0,
          trendLabel: 'vs last period',
          sparklineData: generateSparklineData(30, 50, 90),
        },
        {
          id: 'win-rate',
          title: 'Win Rate',
          value: formatPercentage(data.win_rate),
          trend: 0,
          trendLabel: 'vs last period',
          sparklineData: generateSparklineData(30, 30, 60),
        },
      ];
    } catch (error) {
      console.error('Error fetching scorecard metrics:', error);
      throw error;
    }
  }

  // Funnel Data
  static async getFunnelData(dateRange: DateRangeFilter): Promise<FunnelStage[]> {
    const accountId = getAccountId();
    if (!accountId) {
      throw new Error('User not authenticated');
    }

    try {
      const response = await apiService.get<BackendFunnelResponse>('/analytics/funnel', {
        params: {
          account_id: accountId,
          from_date: dateRange.startDate,
          to_date: dateRange.endDate,
        },
      });

      const data = response.data.data;

      // Calculate total impressions and clicks (mock for now - not in backend yet)
      const impressions = Math.round(data.qualified_leads * 38.5); // Mock multiplier
      const clicks = Math.round(data.qualified_leads * 10); // Mock multiplier

      const stages = [
        { id: 'impressions', label: 'Impressions', value: impressions },
        { id: 'clicks', label: 'Clicks', value: clicks },
        { id: 'qualified', label: 'Qualified Leads', value: data.qualified_leads },
        { id: 'contacted', label: 'Contacted', value: data.contacted_leads },
        { id: 'booked', label: 'Booked', value: data.booked_count },
        { id: 'won', label: 'Won', value: data.won_jobs },
      ];

      // Calculate percentages and conversion rates
      return stages.map((stage, index) => {
        const percentage = (stage.value / stages[0].value) * 100;
        const conversionRate = index > 0 ? (stage.value / stages[index - 1].value) * 100 : 100;

        return {
          ...stage,
          percentage: Math.round(percentage * 10) / 10,
          conversionRate: Math.round(conversionRate * 10) / 10,
        };
      });
    } catch (error) {
      console.error('Error fetching funnel data:', error);
      throw error;
    }
  }

  // Lead Sources
  static async getLeadSources(dateRange: DateRangeFilter): Promise<LeadSource[]> {
    const accountId = getAccountId();
    if (!accountId) {
      throw new Error('User not authenticated');
    }

    try {
      const response = await apiService.get<BackendSourceResponse>('/analytics/sources', {
        params: {
          account_id: accountId,
          from_date: dateRange.startDate,
          to_date: dateRange.endDate,
        },
      });

      // Transform backend data to frontend format
      return response.data.data.map((source, index) => ({
        id: `source-${index}`,
        source: source.campaign ? `${source.channel} - ${source.campaign}` : source.channel,
        leads: Math.round(source.revenue / 100), // Mock calculation - TODO: Get actual lead count from backend
        conversions: source.jobs_won,
        revenue: source.revenue,
        conversionRate: source.jobs_won > 0 ? source.revenue / source.cpbj : 0,
        sparklineData: generateSparklineData(30, 0, Math.round(source.revenue / 30)),
      }));
    } catch (error) {
      console.error('Error fetching lead sources:', error);
      throw error;
    }
  }

  // Operational Levers
  static async getOperationalLevers(dateRange: DateRangeFilter): Promise<OperationalLever[]> {
    const accountId = getAccountId();
    if (!accountId) {
      throw new Error('User not authenticated');
    }

    try {
      // Fetch scorecard and funnel data to compute operational metrics
      const [scorecardResponse, funnelResponse] = await Promise.all([
        apiService.get<BackendScorecardResponse>('/analytics/scorecard', {
          params: {
            account_id: accountId,
            from_date: dateRange.startDate,
            to_date: dateRange.endDate,
          },
        }),
        apiService.get<BackendFunnelResponse>('/analytics/funnel', {
          params: {
            account_id: accountId,
            from_date: dateRange.startDate,
            to_date: dateRange.endDate,
          },
        }),
      ]);

      const scorecard = scorecardResponse.data.data;
      const funnel = funnelResponse.data.data;

      // Calculate qualification rate
      const qualificationRate =
        funnel.qualified_leads > 0
          ? (funnel.qualified_leads / (funnel.qualified_leads * 1.2)) * 100 // Mock denominator
          : 0;

      return [
        {
          id: 'speed-to-lead',
          metric: 'Speed to Lead',
          value: formatHours(scorecard.speed_to_lead_p50),
          target: '<3h',
          status: scorecard.speed_to_lead_p50 < 180 ? 'good' : 'warning',
        },
        {
          id: 'contact-rate',
          metric: 'Contact Rate',
          value: formatPercentage(scorecard.contact_rate),
          target: '>70%',
          status:
            scorecard.contact_rate > 70
              ? 'good'
              : scorecard.contact_rate > 50
                ? 'warning'
                : 'danger',
        },
        {
          id: 'qualification-rate',
          metric: 'Lead Qualification Rate',
          value: formatPercentage(qualificationRate),
          target: '>55%',
          status: qualificationRate > 55 ? 'good' : qualificationRate > 40 ? 'warning' : 'danger',
        },
        {
          id: 'win-rate',
          metric: 'Win Rate',
          value: formatPercentage(scorecard.win_rate),
          target: '>40%',
          status: scorecard.win_rate > 40 ? 'good' : scorecard.win_rate > 25 ? 'warning' : 'danger',
        },
        {
          id: 'conversion-rate',
          metric: 'Lead to Booked %',
          value: formatPercentage(scorecard.lead_to_booked_pct),
          target: '>30%',
          status:
            scorecard.lead_to_booked_pct > 30
              ? 'good'
              : scorecard.lead_to_booked_pct > 20
                ? 'warning'
                : 'danger',
        },
        {
          id: 'cpbj',
          metric: 'Cost Per Booked Job',
          value: formatCurrency(scorecard.cpbj),
          target: '<$200',
          status: scorecard.cpbj < 200 ? 'good' : scorecard.cpbj < 300 ? 'warning' : 'danger',
        },
      ];
    } catch (error) {
      console.error('Error fetching operational levers:', error);
      throw error;
    }
  }

  // Exceptions/Alerts
  static async getExceptions(_dateRange: DateRangeFilter): Promise<Exception[]> {
    const accountId = getAccountId();
    if (!accountId) {
      throw new Error('User not authenticated');
    }

    try {
      const response = await apiService.get<BackendExceptionResponse>('/analytics/exceptions', {
        params: {
          account_id: accountId,
        },
      });

      // Transform backend data to frontend format
      return response.data.data.map((exc, index) => {
        const type =
          exc.severity === 'critical'
            ? ('error' as const)
            : exc.severity === 'high'
              ? ('warning' as const)
              : ('info' as const);

        return {
          id: `exc-${index}`,
          type,
          title: this.getExceptionTitle(exc.type),
          description: exc.message,
          timestamp: new Date().toISOString(), // TODO: Add timestamp to backend
          actionLabel: this.getExceptionAction(exc.type).label,
          actionUrl: this.getExceptionAction(exc.type).url,
        };
      });
    } catch (error) {
      console.error('Error fetching exceptions:', error);
      // Return empty array on error to not break the dashboard
      return [];
    }
  }

  // Helper method to get exception title
  private static getExceptionTitle(type: string): string {
    const titles: Record<string, string> = {
      slow_response: 'Slow Response Time Detected',
      win_rate_drop: 'Win Rate Below Target',
      high_spam: 'High Spam Rate Detected',
    };
    return titles[type] || 'Alert Detected';
  }

  // Helper method to get exception action
  private static getExceptionAction(type: string): { label: string; url: string } {
    const actions: Record<string, { label: string; url: string }> = {
      slow_response: { label: 'View Leads', url: '/dashboard/leads' },
      win_rate_drop: { label: 'View Analytics', url: '/dashboard/analytics' },
      high_spam: { label: 'Review Settings', url: '/dashboard/settings' },
    };
    return actions[type] || { label: 'View Details', url: '/dashboard' };
  }

  // Combined dashboard data
  static async getDashboardData(dateRange: DateRangeFilter) {
    const [scorecard, funnel, sources, levers, exceptions] = await Promise.all([
      this.getScorecardMetrics(dateRange),
      this.getFunnelData(dateRange),
      this.getLeadSources(dateRange),
      this.getOperationalLevers(dateRange),
      this.getExceptions(dateRange),
    ]);

    return {
      scorecard,
      funnel,
      sources,
      levers,
      exceptions,
    };
  }
}

export default AnalyticsService;
