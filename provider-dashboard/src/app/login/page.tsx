'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import styled from '@emotion/styled';
import { useAuth } from '@/hooks/useAuth';
import { Button, Input, Card } from '@/components/ui';
import { LoginFormData } from '@/types';

const LoginContainer = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(
    135deg,
    ${({ theme }) => theme.colors.primary[600]} 0%,
    ${({ theme }) => theme.colors.primary[800]} 100%
  );
  padding: ${({ theme }) => theme.spacing[6]};
`;

const LoginCard = styled(Card)`
  max-width: 450px;
  width: 100%;
`;

const Logo = styled.div`
  text-align: center;
  margin-bottom: ${({ theme }) => theme.spacing[8]};
`;

const LogoText = styled.h1`
  font-size: ${({ theme }) => theme.typography.fontSize['4xl']};
  font-weight: ${({ theme }) => theme.typography.fontWeight.bold};
  color: ${({ theme }) => theme.colors.primary[600]};
  margin-bottom: ${({ theme }) => theme.spacing[2]};
`;

const LogoSubtext = styled.p`
  font-size: ${({ theme }) => theme.typography.fontSize.base};
  color: ${({ theme }) => theme.colors.neutral[600]};
  margin: 0;
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[5]};
`;

const ForgotPassword = styled.a`
  font-size: ${({ theme }) => theme.typography.fontSize.sm};
  color: ${({ theme }) => theme.colors.primary[600]};
  text-align: right;
  margin-top: -${({ theme }) => theme.spacing[3]};
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.primary[700]};
    text-decoration: underline;
  }
`;

export default function LoginPage() {
  const { login, isLoggingIn } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>();

  const onSubmit = (data: LoginFormData) => {
    login(data);
  };

  return (
    <LoginContainer>
      <LoginCard>
        <Logo>
          <LogoText>LocalFix.ai</LogoText>
          <LogoSubtext>Provider Dashboard</LogoSubtext>
        </Logo>

        <Form onSubmit={handleSubmit(onSubmit)}>
          <Input
            id="login-email"
            label="Email Address"
            type="email"
            placeholder="Enter your email"
            fullWidth
            error={errors.email?.message}
            {...register('email', {
              required: 'Email is required',
              pattern: {
                value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                message: 'Invalid email address',
              },
            })}
          />

          <Input
            id="login-password"
            label="Password"
            type="password"
            placeholder="Enter your password"
            fullWidth
            error={errors.password?.message}
            {...register('password', {
              required: 'Password is required',
              minLength: {
                value: 8,
                message: 'Password must be at least 8 characters',
              },
            })}
          />

          <ForgotPassword href="/forgot-password">Forgot password?</ForgotPassword>

          <Button type="submit" fullWidth isLoading={isLoggingIn}>
            Sign In
          </Button>
        </Form>
      </LoginCard>
    </LoginContainer>
  );
}
