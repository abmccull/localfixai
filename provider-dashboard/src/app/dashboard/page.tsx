'use client';

import React from 'react';
import styled from '@emotion/styled';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui';
import { useAnalytics, useLeads, useAppointments } from '@/hooks/useDashboard';
import { format } from 'date-fns';

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: ${({ theme }) => theme.spacing[6]};
  margin-bottom: ${({ theme }) => theme.spacing[8]};
`;

const KPICard = styled(Card)`
  background: linear-gradient(
    135deg,
    ${({ theme }) => theme.colors.white} 0%,
    ${({ theme }) => theme.colors.neutral[50]} 100%
  );
`;

const KPIValue = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize['4xl']};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
  color: ${({ theme }) => theme.colors.primary[600]};
  margin-bottom: ${({ theme }) => theme.spacing[2]};
`;

const KPILabel = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[600]};
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const KPIChange = styled.div<{ isPositive: boolean }>`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme, isPositive }) => (isPositive ? theme.colors.green[600] : theme.colors.red[600])};
  margin-top: ${({ theme }) => theme.spacing[2]};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};
`;

const ActivitySection = styled.div`
  margin-top: ${({ theme }) => theme.spacing[8]};
`;

const ActivityList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const ActivityItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: ${({ theme }) => theme.spacing[4]};
  background-color: ${({ theme }) => theme.colors.white};
  border: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  transition: all ${({ theme }) => theme.transitions.fast};

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary[300]};
    box-shadow: ${({ theme }) => theme.shadows.md};
  }
`;

const ActivityInfo = styled.div`
  flex: 1;
`;

const ActivityTitle = styled.div`
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
`;

const ActivityMeta = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[600]};
`;

const StatusBadge = styled.span<{ status: string }>`
  padding: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.borderRadius.full};
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  ${({ theme, status }) => {
    switch (status) {
      case 'New':
        return `
          background-color: ${theme.colors.primary[100]};
          color: ${theme.colors.primary[700]};
        `;
      case 'Confirmed':
        return `
          background-color: ${theme.colors.green[100]};
          color: ${theme.colors.green[700]};
        `;
      case 'Pending':
        return `
          background-color: ${theme.colors.yellow[100]};
          color: ${theme.colors.yellow[700]};
        `;
      default:
        return `
          background-color: ${theme.colors.neutral[100]};
          color: ${theme.colors.neutral[700]};
        `;
    }
  }}
`;

export default function DashboardPage() {
  const { data: analytics } = useAnalytics();
  const { data: leadsData } = useLeads({ pageSize: 5 });
  // Fetch upcoming appointments for the next 7 days
  useAppointments({
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'),
  });

  const kpis = analytics?.kpis || {
    impressions: 0,
    clicks: 0,
    bookings: 0,
    revenue: 0,
    ctr: 0,
    bookingRate: 0,
    revenuePerLead: 0,
    disputeRate: 0,
  };

  return (
    <DashboardLayout pageTitle="Dashboard">
      <Grid>
        <KPICard>
          <CardContent>
            <KPIValue>{kpis.impressions.toLocaleString()}</KPIValue>
            <KPILabel>Impressions</KPILabel>
            <KPIChange isPositive={true}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 3l5 5H3l5-5z" />
              </svg>
              12.5% vs last week
            </KPIChange>
          </CardContent>
        </KPICard>

        <KPICard>
          <CardContent>
            <KPIValue>{kpis.clicks.toLocaleString()}</KPIValue>
            <KPILabel>Clicks</KPILabel>
            <KPIChange isPositive={true}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 3l5 5H3l5-5z" />
              </svg>
              {kpis.ctr.toFixed(1)}% CTR
            </KPIChange>
          </CardContent>
        </KPICard>

        <KPICard>
          <CardContent>
            <KPIValue>{kpis.bookings.toLocaleString()}</KPIValue>
            <KPILabel>Bookings</KPILabel>
            <KPIChange isPositive={kpis.bookingRate >= 85}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 3l5 5H3l5-5z" />
              </svg>
              {kpis.bookingRate.toFixed(1)}% rate
            </KPIChange>
          </CardContent>
        </KPICard>

        <KPICard>
          <CardContent>
            <KPIValue>${kpis.revenue.toLocaleString()}</KPIValue>
            <KPILabel>Revenue</KPILabel>
            <KPIChange isPositive={true}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 3l5 5H3l5-5z" />
              </svg>
              ${kpis.revenuePerLead.toFixed(2)}/lead
            </KPIChange>
          </CardContent>
        </KPICard>
      </Grid>

      <ActivitySection>
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityList>
              {leadsData?.data.slice(0, 5).map((lead) => (
                <ActivityItem key={lead.id}>
                  <ActivityInfo>
                    <ActivityTitle>New Lead: {lead.category}</ActivityTitle>
                    <ActivityMeta>
                      {lead.zip} ·{' '}
                      {lead.createdAt && !isNaN(new Date(lead.createdAt).getTime())
                        ? format(new Date(lead.createdAt), 'MMM dd, yyyy HH:mm')
                        : 'Date unavailable'}
                    </ActivityMeta>
                  </ActivityInfo>
                  <StatusBadge status={lead.status}>{lead.status}</StatusBadge>
                </ActivityItem>
              ))}
              {(!leadsData || leadsData.data.length === 0) && (
                <ActivityMeta style={{ textAlign: 'center', padding: '2rem' }}>
                  No recent activity
                </ActivityMeta>
              )}
            </ActivityList>
          </CardContent>
        </Card>
      </ActivitySection>
    </DashboardLayout>
  );
}
