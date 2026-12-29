'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import styled from '@emotion/styled';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Input, Select, Button, Modal } from '@/components/ui';
import { useLeads, useUpdateLeadStatus, useUpdateLead, useLead } from '@/hooks/useDashboard';
import { Lead, LeadStatus } from '@/types';
import { format, formatDistanceToNow } from 'date-fns';
import type { DropResult } from '@/components/DragDropWrapper';

// Import components from the dynamic module
const DragDropContext = dynamic(
  () => import('@/components/DragDropWrapper').then((mod) => mod.DragDropContext),
  { ssr: false }
);

const Droppable = dynamic(
  () => import('@/components/DragDropWrapper').then((mod) => mod.Droppable),
  { ssr: false }
);

const Draggable = dynamic(
  () => import('@/components/DragDropWrapper').then((mod) => mod.Draggable),
  { ssr: false }
);

const FiltersContainer = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[4]};
  margin-bottom: ${({ theme }) => theme.spacing[6]};
  flex-wrap: wrap;
`;

const KanbanBoard = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: ${({ theme }) => theme.spacing[4]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};

  @media (max-width: 1400px) {
    grid-template-columns: repeat(3, 1fr);
  }

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, 1fr);
  }

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

// Status color mapping for visual differentiation
const STATUS_COLORS: Record<LeadStatus, { bg: string; border: string; accent: string }> = {
  New: {
    bg: '#EFF6FF', // Light blue - urgency
    border: '#3B82F6',
    accent: '#1D4ED8',
  },
  Contacted: {
    bg: '#F3E8FF', // Light purple - engagement started
    border: '#A855F7',
    accent: '#7C3AED',
  },
  Quoted: {
    bg: '#FEF3C7', // Light yellow - pending decision
    border: '#F59E0B',
    accent: '#D97706',
  },
  Scheduled: {
    bg: '#DBEAFE', // Sky blue - confirmed appointment
    border: '#0EA5E9',
    accent: '#0284C7',
  },
  InProgress: {
    bg: '#FFEDD5', // Light orange - active work
    border: '#F97316',
    accent: '#EA580C',
  },
  Completed: {
    bg: '#D1FAE5', // Light green - success
    border: '#10B981',
    accent: '#059669',
  },
  Lost: {
    bg: '#FEE2E2', // Light red - did not convert
    border: '#EF4444',
    accent: '#DC2626',
  },
};

const Column = styled.div<{ status: LeadStatus }>`
  background-color: ${({ status }) => STATUS_COLORS[status]?.bg || '#F9FAFB'};
  border: 2px solid ${({ status }) => STATUS_COLORS[status]?.border || '#E5E7EB'};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  padding: ${({ theme }) => theme.spacing[4]};
  display: flex;
  flex-direction: column;
  min-height: 400px;
  max-height: 600px;
  transition: all 0.2s ease;

  &:hover {
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  }
`;

const ColumnContent = styled.div<{ status: LeadStatus }>`
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;

  /* Custom scrollbar for columns */
  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: ${({ status }) => STATUS_COLORS[status]?.border || '#D1D5DB'};
    border-radius: 3px;
    opacity: 0.5;
  }
`;

const ColumnHeader = styled.div<{ status: LeadStatus }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: ${({ theme }) => theme.spacing[4]};
  padding-bottom: ${({ theme }) => theme.spacing[3]};
  border-bottom: 3px solid ${({ status }) => STATUS_COLORS[status]?.accent || '#D1D5DB'};
  flex-shrink: 0;
`;

const ColumnTitle = styled.h3`
  font-size: ${({ theme }) => theme.typography.fontSize.lg};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin: 0;
`;

const ColumnCount = styled.span`
  background-color: ${({ theme }) => theme.colors.neutral[200]};
  color: ${({ theme }) => theme.colors.neutral[700]};
  padding: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.borderRadius.full};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
`;

const LeadCard = styled.div`
  background-color: ${({ theme }) => theme.colors.white};
  border: 1px solid ${({ theme }) => theme.colors.neutral[200]};
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  padding: ${({ theme }) => theme.spacing[4]};
  margin-bottom: ${({ theme }) => theme.spacing[3]};
  cursor: grab;
  transition: all ${({ theme }) => theme.transitions.fast};
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary[400]};
    box-shadow: ${({ theme }) => theme.shadows.md};
    transform: translateY(-2px);
  }

  &:active {
    cursor: grabbing;
  }
`;

const LeadHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: ${({ theme }) => theme.spacing[3]};
`;

const LeadHeaderLeft = styled.div`
  flex: 1;
`;

const LeadHeaderRight = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  align-items: center;
`;

const IconButton = styled.button`
  background: none;
  border: none;
  padding: ${({ theme }) => theme.spacing[1]};
  cursor: pointer;
  color: ${({ theme }) => theme.colors.neutral[500]};
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: ${({ theme }) => theme.borderRadius.md};
  transition: all ${({ theme }) => theme.transitions.fast};

  &:hover {
    background-color: ${({ theme }) => theme.colors.neutral[100]};
    color: ${({ theme }) => theme.colors.primary[600]};
  }

  svg {
    width: 16px;
    height: 16px;
  }
`;

const LeadName = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.base};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
`;

const LeadCategory = styled.div`
  display: inline-block;
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.primary[700]};
  background-color: ${({ theme }) => theme.colors.primary[50]};
  padding: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const LeadContacts = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  margin-bottom: ${({ theme }) => theme.spacing[3]};
  padding-bottom: ${({ theme }) => theme.spacing[3]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.neutral[100]};
`;

const ContactLink = styled.a`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[700]};
  text-decoration: none;
  transition: color ${({ theme }) => theme.transitions.fast};

  &:hover {
    color: ${({ theme }) => theme.colors.primary[600]};
  }

  svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }
`;

const LeadFooter = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const LeadTime = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  color: ${({ theme }) => theme.colors.neutral[500]};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};

  svg {
    width: 12px;
    height: 12px;
  }
`;

const LeadBadge = styled.div<{ urgent?: boolean }>`
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  padding: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.borderRadius.full};
  background-color: ${({ urgent, theme }) =>
    urgent ? theme.colors.red?.[100] || '#FEE2E2' : theme.colors.neutral[100]};
  color: ${({ urgent, theme }) =>
    urgent ? theme.colors.red?.[700] || '#DC2626' : theme.colors.neutral[700]};
`;

const ModalContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const DetailRow = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  align-items: flex-start;
`;

const DetailLabel = styled.span`
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[700]};
  min-width: 120px;
`;

const DetailValue = styled.span`
  color: ${({ theme }) => theme.colors.neutral[900]};
`;

const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Quoted',
  'Scheduled',
  'InProgress',
  'Completed',
  'Lost',
];

// Display labels for better readability (with spaces)
const STATUS_LABELS: Record<LeadStatus, string> = {
  New: 'New',
  Contacted: 'Contacted',
  Quoted: 'Quoted',
  Scheduled: 'Scheduled',
  InProgress: 'In Progress',
  Completed: 'Completed',
  Lost: 'Lost',
};

export default function LeadsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    user_name: '',
    user_email: '',
    user_phone: '',
    project_summary: '',
  });

  const { data: leadsData } = useLeads({ status: statusFilter || undefined });
  const { data: selectedLead } = useLead(selectedLeadId || '');
  const updateLeadStatus = useUpdateLeadStatus();
  const updateLead = useUpdateLead();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (selectedLead) {
      setEditForm({
        user_name: selectedLead.userName || '',
        user_email: selectedLead.userEmail || '',
        user_phone: selectedLead.userPhone || '',
        project_summary: selectedLead.projectSummary || '',
      });
      setIsEditing(false);
    }
  }, [selectedLead]);

  const filterLeads = (leads: Lead[], status: LeadStatus) => {
    return leads
      .filter((lead) => lead.status === status)
      .filter((lead) =>
        searchTerm
          ? lead.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
            lead.zip.includes(searchTerm) ||
            lead.userName?.toLowerCase().includes(searchTerm.toLowerCase())
          : true
      );
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    await updateLeadStatus.mutateAsync({ id: leadId, status: newStatus });
    setSelectedLeadId(null);
  };

  const handleSaveEdits = async () => {
    if (!selectedLeadId) return;
    await updateLead.mutateAsync({ id: selectedLeadId, data: editForm });
    setIsEditing(false);
  };

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    // Dropped outside a valid droppable
    if (!destination) {
      return;
    }

    // Dropped in the same column
    if (destination.droppableId === source.droppableId) {
      return;
    }

    // Update lead status
    const newStatus = destination.droppableId as LeadStatus;
    try {
      await updateLeadStatus.mutateAsync({ id: draggableId, status: newStatus });
    } catch (error) {
      console.error('Failed to update lead status:', error);
    }
  };

  const handleLeadClick = (e: React.MouseEvent, leadId: string) => {
    // Prevent opening modal if user is dragging
    const target = e.target as HTMLElement;
    if (target.closest('[data-rbd-drag-handle-context-id]')) {
      e.preventDefault();
      return;
    }
    setSelectedLeadId(leadId);
  };

  const isUrgent = (lead: Lead): boolean => {
    if (!lead.createdAt) return false;
    const created = new Date(lead.createdAt);
    const hoursOld = (Date.now() - created.getTime()) / (1000 * 60 * 60);
    return lead.status === 'New' && hoursOld < 24;
  };

  const getLeadAge = (lead: Lead): string => {
    if (!lead.createdAt || isNaN(new Date(lead.createdAt).getTime())) {
      return 'Date unavailable';
    }
    try {
      return formatDistanceToNow(new Date(lead.createdAt), { addSuffix: true });
    } catch {
      return 'Date unavailable';
    }
  };

  return (
    <DashboardLayout pageTitle="Leads">
      <FiltersContainer>
        <Input
          placeholder="Search by name, category, or ZIP..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          leftIcon={
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M11.5 7a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zm-.82 4.74a6 6 0 111.06-1.06l3.04 3.04a.75.75 0 11-1.06 1.06l-3.04-3.04z"
                clipRule="evenodd"
              />
            </svg>
          }
        />

        <Select
          options={[
            { value: '', label: 'All Statuses' },
            ...LEAD_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
          ]}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
      </FiltersContainer>

      {!isMounted ? (
        <div>Loading...</div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <KanbanBoard>
            {LEAD_STATUSES.map((status) => {
              const leads = filterLeads(leadsData?.data || [], status);
              return (
                <Column key={status} status={status}>
                  <ColumnHeader status={status}>
                    <ColumnTitle>{STATUS_LABELS[status]}</ColumnTitle>
                    <ColumnCount>{leads.length}</ColumnCount>
                  </ColumnHeader>

                  <Droppable droppableId={status}>
                    {(provided) => (
                      <ColumnContent
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        status={status}
                      >
                        {leads.map((lead, index) => (
                          <Draggable key={lead.id} draggableId={lead.id} index={index}>
                            {(provided) => (
                              <LeadCard
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                onClick={(e) => handleLeadClick(e, lead.id)}
                              >
                                <LeadHeader>
                                  <LeadHeaderLeft>
                                    <LeadName>{lead.userName || 'Name not provided'}</LeadName>
                                    <LeadCategory>{lead.category}</LeadCategory>
                                    {isUrgent(lead) && <LeadBadge urgent>URGENT</LeadBadge>}
                                  </LeadHeaderLeft>
                                  <LeadHeaderRight>
                                    <IconButton
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedLeadId(lead.id);
                                      }}
                                      title="View details"
                                    >
                                      <svg
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                        />
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                        />
                                      </svg>
                                    </IconButton>
                                    <IconButton
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedLeadId(lead.id);
                                      }}
                                      title="Edit lead"
                                    >
                                      <svg
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                        />
                                      </svg>
                                    </IconButton>
                                  </LeadHeaderRight>
                                </LeadHeader>

                                <LeadContacts>
                                  {lead.userPhone && (
                                    <ContactLink
                                      href={`tel:${lead.userPhone}`}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <svg
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                                        />
                                      </svg>
                                      {lead.userPhone}
                                    </ContactLink>
                                  )}
                                  {lead.userEmail && (
                                    <ContactLink
                                      href={`mailto:${lead.userEmail}`}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <svg
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                        />
                                      </svg>
                                      {lead.userEmail}
                                    </ContactLink>
                                  )}
                                </LeadContacts>

                                <LeadFooter>
                                  <LeadTime>
                                    <svg
                                      width="14"
                                      height="14"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                      />
                                    </svg>
                                    {getLeadAge(lead)}
                                  </LeadTime>
                                  <LeadBadge>{lead.zip}</LeadBadge>
                                </LeadFooter>
                              </LeadCard>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </ColumnContent>
                    )}
                  </Droppable>
                </Column>
              );
            })}
          </KanbanBoard>
        </DragDropContext>
      )}

      <Modal
        isOpen={!!selectedLeadId && !!selectedLead}
        onClose={() => {
          setSelectedLeadId(null);
          setIsEditing(false);
        }}
        title="Lead Details"
        size="lg"
        footer={
          <>
            {isEditing ? (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setIsEditing(false);
                    if (selectedLead) {
                      setEditForm({
                        user_name: selectedLead.userName || '',
                        user_email: selectedLead.userEmail || '',
                        user_phone: selectedLead.userPhone || '',
                        project_summary: selectedLead.projectSummary || '',
                      });
                    }
                  }}
                >
                  Cancel
                </Button>
                <Button variant="primary" onClick={handleSaveEdits}>
                  Save Changes
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSelectedLeadId(null);
                    setIsEditing(false);
                  }}
                >
                  Close
                </Button>
                <Button variant="primary" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              </>
            )}
          </>
        }
      >
        {selectedLead && (
          <ModalContent>
            <DetailRow>
              <DetailLabel>Category:</DetailLabel>
              <DetailValue>{selectedLead.category}</DetailValue>
            </DetailRow>
            <DetailRow>
              <DetailLabel>ZIP Code:</DetailLabel>
              <DetailValue>{selectedLead.zip}</DetailValue>
            </DetailRow>
            <DetailRow>
              <DetailLabel>Name:</DetailLabel>
              {isEditing ? (
                <Input
                  value={editForm.user_name}
                  onChange={(e) => setEditForm({ ...editForm, user_name: e.target.value })}
                  placeholder="Customer name"
                  fullWidth
                />
              ) : (
                <DetailValue>{selectedLead.userName || 'Not provided'}</DetailValue>
              )}
            </DetailRow>
            <DetailRow>
              <DetailLabel>Email:</DetailLabel>
              {isEditing ? (
                <Input
                  type="email"
                  value={editForm.user_email}
                  onChange={(e) => setEditForm({ ...editForm, user_email: e.target.value })}
                  placeholder="customer@example.com"
                  fullWidth
                />
              ) : (
                <DetailValue>{selectedLead.userEmail || 'Not provided'}</DetailValue>
              )}
            </DetailRow>
            <DetailRow>
              <DetailLabel>Phone:</DetailLabel>
              {isEditing ? (
                <Input
                  type="tel"
                  value={editForm.user_phone}
                  onChange={(e) => setEditForm({ ...editForm, user_phone: e.target.value })}
                  placeholder="+1234567890"
                  fullWidth
                />
              ) : (
                <DetailValue>{selectedLead.userPhone || 'Not provided'}</DetailValue>
              )}
            </DetailRow>
            <DetailRow>
              <DetailLabel>Project:</DetailLabel>
              {isEditing ? (
                <Input
                  value={editForm.project_summary}
                  onChange={(e) => setEditForm({ ...editForm, project_summary: e.target.value })}
                  placeholder="Project description"
                  fullWidth
                />
              ) : (
                <DetailValue>{selectedLead.projectSummary || 'Not provided'}</DetailValue>
              )}
            </DetailRow>
            <DetailRow>
              <DetailLabel>Created:</DetailLabel>
              <DetailValue>
                {selectedLead.createdAt && !isNaN(new Date(selectedLead.createdAt).getTime())
                  ? format(new Date(selectedLead.createdAt), 'MMM dd, yyyy HH:mm')
                  : 'Date unavailable'}
              </DetailValue>
            </DetailRow>
            <DetailRow>
              <DetailLabel>Change Status:</DetailLabel>
              <Select
                options={LEAD_STATUSES.map((status) => ({
                  value: status,
                  label: STATUS_LABELS[status],
                }))}
                value={selectedLead.status}
                onChange={(e) => handleStatusChange(selectedLead.id, e.target.value)}
                fullWidth
              />
            </DetailRow>
          </ModalContent>
        )}
      </Modal>
    </DashboardLayout>
  );
}
