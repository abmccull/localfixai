import React from 'react';
import styled from '@emotion/styled';
import { formatDistanceToNow } from 'date-fns';
import { Exception } from '@/services/analytics.service';
import { useRouter } from 'next/navigation';

interface ExceptionsListProps {
  exceptions: Exception[];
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

const ExceptionsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const ExceptionCard = styled.div<{ type: 'warning' | 'error' | 'info' }>`
  display: flex;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[5]};
  background-color: ${({ theme, type }) => {
    switch (type) {
      case 'error':
        return theme.colors.red[50];
      case 'warning':
        return theme.colors.yellow[50];
      case 'info':
        return theme.colors.primary[50];
      default:
        return theme.colors.neutral[50];
    }
  }};
  border-left: 4px solid
    ${({ theme, type }) => {
      switch (type) {
        case 'error':
          return theme.colors.red[500];
        case 'warning':
          return theme.colors.yellow[500];
        case 'info':
          return theme.colors.primary[500];
        default:
          return theme.colors.neutral[500];
      }
    }};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  transition: all ${({ theme }) => theme.transitions.base};

  &:hover {
    box-shadow: ${({ theme }) => theme.shadows.md};
    transform: translateX(4px);
  }
`;

const IconContainer = styled.div<{ type: 'warning' | 'error' | 'info' }>`
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: ${({ theme }) => theme.borderRadius.full};
  background-color: ${({ theme, type }) => {
    switch (type) {
      case 'error':
        return theme.colors.red[100];
      case 'warning':
        return theme.colors.yellow[100];
      case 'info':
        return theme.colors.primary[100];
      default:
        return theme.colors.neutral[100];
    }
  }};
  color: ${({ theme, type }) => {
    switch (type) {
      case 'error':
        return theme.colors.red[700];
      case 'warning':
        return theme.colors.yellow[700];
      case 'info':
        return theme.colors.primary[700];
      default:
        return theme.colors.neutral[700];
    }
  }};
  font-size: ${({ theme }) => theme.typography.fontSize.xl};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
`;

const Content = styled.div`
  flex: 1;
  min-width: 0;
`;

const ExceptionHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: ${({ theme }) => theme.spacing[2]};
  gap: ${({ theme }) => theme.spacing[3]};
`;

const ExceptionTitle = styled.h4`
  font-size: ${({ theme }) => theme.typography.fontSize.base};
  font-weight: ${({ theme }) => theme.typography.fontWeight.semibold};
  color: ${({ theme }) => theme.colors.neutral[900]};
  margin: 0;
`;

const Timestamp = styled.div`
  font-size: ${({ theme }) => theme.typography.fontSize.xs};
  color: ${({ theme }) => theme.colors.neutral[500]};
  white-space: nowrap;
  flex-shrink: 0;
`;

const Description = styled.p`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.neutral[700]};
  margin: 0 0 ${({ theme }) => theme.spacing[3]} 0;
  line-height: ${({ theme }) => theme.typography.lineHeight.relaxed};
`;

const ActionButton = styled.button`
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  font-weight: ${({ theme }) => theme.typography.fontWeight.medium};
  color: ${({ theme }) => theme.colors.primary[700]};
  background-color: ${({ theme }) => theme.colors.white};
  border: 1px solid ${({ theme }) => theme.colors.primary[300]};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  cursor: pointer;
  transition: all ${({ theme }) => theme.transitions.fast};

  &:hover {
    background-color: ${({ theme }) => theme.colors.primary[50]};
    border-color: ${({ theme }) => theme.colors.primary[400]};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary[600]};
    outline-offset: 2px;
  }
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
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent);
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

const SkeletonCard = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[5]};
  background-color: ${({ theme }) => theme.colors.neutral[50]};
  border-left: 4px solid ${({ theme }) => theme.colors.neutral[300]};
  border-radius: ${({ theme }) => theme.borderRadius.md};
`;

const SkeletonCircle = styled.div`
  width: 40px;
  height: 40px;
  border-radius: ${({ theme }) => theme.borderRadius.full};
  background-color: ${({ theme }) => theme.colors.neutral[200]};
  flex-shrink: 0;
`;

const EmptyState = styled.div`
  text-align: center;
  padding: ${({ theme }) => theme.spacing[8]};
  color: ${({ theme }) => theme.colors.neutral[500]};
`;

const getExceptionIcon = (type: 'warning' | 'error' | 'info'): string => {
  switch (type) {
    case 'error':
      return '';
    case 'warning':
      return '!';
    case 'info':
      return 'i';
    default:
      return '?';
  }
};

const LoadingSkeleton: React.FC = () => (
  <SkeletonContainer>
    <SkeletonLine width="40%" height="24px" />
    <SkeletonLine width="60%" height="16px" />
    <div style={{ marginTop: '32px' }}>
      {Array.from({ length: 3 }).map((_, index) => (
        <SkeletonCard key={index}>
          <SkeletonCircle />
          <div style={{ flex: 1 }}>
            <SkeletonLine width="70%" height="20px" />
            <SkeletonLine width="100%" height="16px" />
            <SkeletonLine width="30%" height="32px" />
          </div>
        </SkeletonCard>
      ))}
    </div>
  </SkeletonContainer>
);

export const ExceptionsListComponent: React.FC<ExceptionsListProps> = ({
  exceptions,
  isLoading,
}) => {
  const router = useRouter();

  const handleActionClick = (url: string) => {
    router.push(url);
  };

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!exceptions || exceptions.length === 0) {
    return (
      <Container>
        <Header>
          <Title>Exceptions & Alerts</Title>
          <Subtitle>No issues detected - all systems operating normally</Subtitle>
        </Header>
        <EmptyState>
          <p>No exceptions or alerts to display</p>
        </EmptyState>
      </Container>
    );
  }

  return (
    <Container>
      <Header>
        <Title>Exceptions & Alerts</Title>
        <Subtitle>Important issues and notifications requiring attention</Subtitle>
      </Header>

      <ExceptionsList>
        {exceptions.map((exception) => (
          <ExceptionCard key={exception.id} type={exception.type}>
            <IconContainer type={exception.type}>{getExceptionIcon(exception.type)}</IconContainer>
            <Content>
              <ExceptionHeader>
                <ExceptionTitle>{exception.title}</ExceptionTitle>
                <Timestamp>
                  {exception.timestamp
                    ? formatDistanceToNow(new Date(exception.timestamp), {
                        addSuffix: true,
                      })
                    : 'Recently'}
                </Timestamp>
              </ExceptionHeader>
              <Description>{exception.description}</Description>
              {exception.actionLabel && exception.actionUrl && (
                <ActionButton
                  onClick={() => exception.actionUrl && handleActionClick(exception.actionUrl)}
                >
                  {exception.actionLabel}
                </ActionButton>
              )}
            </Content>
          </ExceptionCard>
        ))}
      </ExceptionsList>
    </Container>
  );
};

export default ExceptionsListComponent;
