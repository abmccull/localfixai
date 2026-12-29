'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import styled from '@emotion/styled';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent, Input, Button } from '@/components/ui';
import { useProviderOrg, useUpdateProviderOrg } from '@/hooks/useDashboard';
import { NotificationPreferencesFormData } from '@/types';

const Grid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const FormActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[4]};
`;

const CheckboxGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const CheckboxLabel = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  cursor: pointer;
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[700]};

  input {
    width: 18px;
    height: 18px;
    cursor: pointer;
  }
`;

export default function SettingsPage() {
  const { data: providerOrg } = useProviderOrg();
  const updateProviderOrg = useUpdateProviderOrg();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NotificationPreferencesFormData>({
    defaultValues: {
      email: providerOrg?.notifySettings.email || true,
      sms: providerOrg?.notifySettings.sms || true,
      webhookUrl: providerOrg?.notifySettings.webhookUrl || '',
    },
  });

  const onSubmit = (data: NotificationPreferencesFormData) => {
    updateProviderOrg.mutate({
      notifySettings: data,
    });
  };

  return (
    <DashboardLayout pageTitle="Settings">
      <Grid>
        <Card>
          <CardHeader>
            <CardTitle>Notification Preferences</CardTitle>
          </CardHeader>
          <CardContent>
            <Form onSubmit={handleSubmit(onSubmit)}>
              <CheckboxGroup>
                <CheckboxLabel>
                  <input type="checkbox" {...register('email')} />
                  Email Notifications
                </CheckboxLabel>
                <CheckboxLabel>
                  <input type="checkbox" {...register('sms')} />
                  SMS Notifications
                </CheckboxLabel>
              </CheckboxGroup>

              <Input
                label="Webhook URL (Optional)"
                placeholder="https://your-api.com/webhook"
                fullWidth
                helperText="Receive lead events via HTTP POST"
                error={errors.webhookUrl?.message}
                {...register('webhookUrl', {
                  validate: (value) =>
                    !value ||
                    /^https?:\/\/.+/i.test(value) ||
                    'Webhook URL must start with http:// or https://',
                })}
              />

              <FormActions>
                <Button type="submit" isLoading={updateProviderOrg.isPending}>
                  Save Changes
                </Button>
              </FormActions>
            </Form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Service Areas</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Manage your service territories and ZIP codes.</p>
            <Button style={{ marginTop: '1rem' }}>Manage Territories</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Compliance Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Upload and manage license and insurance documents.</p>
            <Button style={{ marginTop: '1rem' }}>Upload Documents</Button>
          </CardContent>
        </Card>
      </Grid>
    </DashboardLayout>
  );
}
