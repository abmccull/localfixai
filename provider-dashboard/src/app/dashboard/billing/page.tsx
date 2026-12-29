'use client';

import React from 'react';
import styled from '@emotion/styled';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent, Button } from '@/components/ui';
import { useInvoices } from '@/hooks/useDashboard';
import { format } from 'date-fns';

const Grid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
`;

const Th = styled.th`
  text-align: left;
  padding: ${({ theme }) => theme.spacing[3]};
  border-bottom: 2px solid ${({ theme }) => theme.colors.neutral[300]};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[700]};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
`;

const Td = styled.td`
  padding: ${({ theme }) => theme.spacing[3]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  color: ${({ theme }) => theme.colors.neutral[900]};
`;

const StatusBadge = styled.span<{ status: string }>`
  padding: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.borderRadius.full};
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  ${({ theme, status }) => {
    switch (status) {
      case 'paid':
        return `
          background-color: ${theme.colors.green[100]};
          color: ${theme.colors.green[700]};
        `;
      case 'open':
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

export default function BillingPage() {
  const { data: invoicesData } = useInvoices();

  return (
    <DashboardLayout pageTitle="Billing">
      <Grid>
        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <thead>
                <tr>
                  <Th>Invoice ID</Th>
                  <Th>Period</Th>
                  <Th>Leads</Th>
                  <Th>Amount</Th>
                  <Th>Status</Th>
                  <Th>Due Date</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {invoicesData?.data.map((invoice) => (
                  <tr key={invoice.id}>
                    <Td>{invoice.id.slice(0, 8)}...</Td>
                    <Td>
                      {invoice.periodStart && !isNaN(new Date(invoice.periodStart).getTime())
                        ? format(new Date(invoice.periodStart), 'MMM dd')
                        : 'N/A'}{' '}
                      -{' '}
                      {invoice.periodEnd && !isNaN(new Date(invoice.periodEnd).getTime())
                        ? format(new Date(invoice.periodEnd), 'MMM dd, yyyy')
                        : 'N/A'}
                    </Td>
                    <Td>{invoice.leadCount}</Td>
                    <Td>${invoice.amount.toFixed(2)}</Td>
                    <Td>
                      <StatusBadge status={invoice.status}>{invoice.status}</StatusBadge>
                    </Td>
                    <Td>
                      {invoice.dueDate && !isNaN(new Date(invoice.dueDate).getTime())
                        ? format(new Date(invoice.dueDate), 'MMM dd, yyyy')
                        : 'N/A'}
                    </Td>
                    <Td>
                      <Button size="sm" variant="ghost">
                        Download
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Method</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Manage your payment methods and billing information.</p>
            <Button style={{ marginTop: '1rem' }}>Update Payment Method</Button>
          </CardContent>
        </Card>
      </Grid>
    </DashboardLayout>
  );
}
