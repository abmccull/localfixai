'use client';

import React, { useState } from 'react';
import styled from '@emotion/styled';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, Button } from '@/components/ui';
import { useAppointments } from '@/hooks/useDashboard';
import { format, addDays, startOfWeek, endOfWeek } from 'date-fns';
import { Appointment } from '@/types';

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;

const CalendarContainer = styled(Card)`
  overflow-x: auto;
`;

const CalendarGrid = styled.div`
  display: grid;
  grid-template-columns: 80px repeat(7, 1fr);
  min-width: 800px;
`;

const TimeSlot = styled.div`
  border-top: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  padding: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[600]};
`;

const DayHeader = styled.div`
  padding: ${({ theme }) => theme.spacing[4]};
  text-align: center;
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  border-bottom: 2px solid ${({ theme }) => theme.colors.neutral[300]};
`;

const AppointmentSlot = styled.div<{ hasAppointment: boolean }>`
  border-top: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  border-left: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  min-height: 60px;
  padding: ${({ theme }) => theme.spacing[2]};
  background-color: ${({ theme, hasAppointment }) =>
    hasAppointment ? theme.colors.primary[50] : theme.colors.white};
  cursor: pointer;

  &:hover {
    background-color: ${({ theme }) => theme.colors.neutral[50]};
  }
`;

const AppointmentCard = styled.div`
  background-color: ${({ theme }) => theme.colors.primary[600]};
  color: ${({ theme }) => theme.colors.white};
  padding: ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.borderRadius.base};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
`;

export default function SchedulePage() {
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const startDate = startOfWeek(currentWeek);
  const endDate = endOfWeek(currentWeek);

  const { data: appointments = [] } = useAppointments({
    startDate: format(startDate, 'yyyy-MM-dd'),
    endDate: format(endDate, 'yyyy-MM-dd'),
  });

  const hours = Array.from({ length: 12 }, (_, i) => i + 7); // 7 AM to 6 PM
  const days = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));

  const getAppointmentForSlot = (day: Date, hour: number): Appointment | undefined => {
    return appointments.find((apt) => {
      const aptDate = new Date(apt.startTime);
      return (
        aptDate.getDate() === day.getDate() &&
        aptDate.getMonth() === day.getMonth() &&
        aptDate.getHours() === hour
      );
    });
  };

  return (
    <DashboardLayout pageTitle="Schedule">
      <Header>
        <div>
          <Button variant="ghost" onClick={() => setCurrentWeek(addDays(currentWeek, -7))}>
            Previous Week
          </Button>
          <Button variant="ghost" onClick={() => setCurrentWeek(new Date())}>
            Today
          </Button>
          <Button variant="ghost" onClick={() => setCurrentWeek(addDays(currentWeek, 7))}>
            Next Week
          </Button>
        </div>
      </Header>

      <CalendarContainer>
        <CalendarGrid>
          <div />
          {days.map((day) => (
            <DayHeader key={day.toString()}>
              {format(day, 'EEE, MMM d')}
            </DayHeader>
          ))}

          {hours.map((hour) => (
            <React.Fragment key={hour}>
              <TimeSlot>{format(new Date().setHours(hour, 0, 0), 'h:mm a')}</TimeSlot>
              {days.map((day) => {
                const appointment = getAppointmentForSlot(day, hour);
                return (
                  <AppointmentSlot key={`${day}-${hour}`} hasAppointment={!!appointment}>
                    {appointment && (
                      <AppointmentCard>
                        {appointment.visitType} - {appointment.status}
                      </AppointmentCard>
                    )}
                  </AppointmentSlot>
                );
              })}
            </React.Fragment>
          ))}
        </CalendarGrid>
      </CalendarContainer>
    </DashboardLayout>
  );
}
