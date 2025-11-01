import Stripe from 'stripe';
import config from '../../config';
import logger from '../../utils/logger';
import { withRetry, CircuitBreaker } from '../../utils/retry';
import { ExternalServiceError, ValidationError } from '../../utils/errors';

interface CreateCustomerParams {
  email: string;
  name: string;
  metadata?: Record<string, string>;
}

interface CreateSubscriptionParams {
  customerId: string;
  priceId: string;
  metadata?: Record<string, string>;
}

interface ReportUsageParams {
  subscriptionItemId: string;
  quantity: number;
  timestamp?: number;
  action?: 'increment' | 'set';
}

interface CreateInvoiceItemParams {
  customerId: string;
  amount: number;
  currency: string;
  description: string;
  metadata?: Record<string, string>;
}

interface DisputeParams {
  leadId: string;
  reason: string;
  amount: number;
}

export class StripeBillingService {
  private stripe: Stripe;
  private circuitBreaker: CircuitBreaker;

  constructor() {
    if (!config.stripe.secretKey) {
      throw new Error('Stripe secret key is not configured');
    }

    this.stripe = new Stripe(config.stripe.secretKey, {
      apiVersion: '2023-10-16',
      typescript: true,
    });

    this.circuitBreaker = new CircuitBreaker(5, 60000, 30000);

    logger.info('Stripe Billing Service initialized');
  }

  async createCustomer(params: CreateCustomerParams): Promise<Stripe.Customer> {
    const logContext = {
      service: 'Stripe',
      method: 'createCustomer',
      email: params.email
    };

    logger.info({ ...logContext, msg: 'Creating Stripe customer' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const customer = await this.stripe.customers.create({
            email: params.email,
            name: params.name,
            metadata: params.metadata || {},
          });

          logger.info({
            ...logContext,
            msg: 'Customer created',
            customerId: customer.id
          });

          return customer;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Stripe', 'Failed to create customer', error);
    }
  }

  async getCustomer(customerId: string): Promise<Stripe.Customer> {
    if (!customerId) {
      throw new ValidationError('Customer ID is required');
    }

    const logContext = {
      service: 'Stripe',
      method: 'getCustomer',
      customerId
    };

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const customer = await this.stripe.customers.retrieve(customerId);

          if (customer.deleted) {
            throw new ValidationError('Customer has been deleted');
          }

          return customer as Stripe.Customer;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async createMeteredSubscription(params: CreateSubscriptionParams): Promise<Stripe.Subscription> {
    const logContext = {
      service: 'Stripe',
      method: 'createMeteredSubscription',
      customerId: params.customerId
    };

    logger.info({ ...logContext, msg: 'Creating metered subscription' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const subscription = await this.stripe.subscriptions.create({
            customer: params.customerId,
            items: [{
              price: params.priceId,
            }],
            billing_cycle_anchor: this.getNextMonday(),
            billing_thresholds: {
              amount_gte: 50000,
            },
            metadata: params.metadata || {},
          });

          logger.info({
            ...logContext,
            msg: 'Subscription created',
            subscriptionId: subscription.id
          });

          return subscription;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Stripe', 'Failed to create subscription', error);
    }
  }

  async reportUsage(params: ReportUsageParams): Promise<Stripe.UsageRecord> {
    const logContext = {
      service: 'Stripe',
      method: 'reportUsage',
      subscriptionItemId: params.subscriptionItemId,
      quantity: params.quantity
    };

    logger.info({ ...logContext, msg: 'Reporting usage' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const usageRecord = await this.stripe.subscriptionItems.createUsageRecord(
            params.subscriptionItemId,
            {
              quantity: params.quantity,
              timestamp: params.timestamp || Math.floor(Date.now() / 1000),
              action: params.action || 'increment',
            }
          );

          logger.info({
            ...logContext,
            msg: 'Usage reported',
            usageRecordId: usageRecord.id
          });

          return usageRecord;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Stripe', 'Failed to report usage', error);
    }
  }

  async createInvoiceItem(params: CreateInvoiceItemParams): Promise<Stripe.InvoiceItem> {
    const logContext = {
      service: 'Stripe',
      method: 'createInvoiceItem',
      customerId: params.customerId,
      amount: params.amount
    };

    logger.info({ ...logContext, msg: 'Creating invoice item' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const invoiceItem = await this.stripe.invoiceItems.create({
            customer: params.customerId,
            amount: params.amount,
            currency: params.currency,
            description: params.description,
            metadata: params.metadata || {},
          });

          logger.info({
            ...logContext,
            msg: 'Invoice item created',
            invoiceItemId: invoiceItem.id
          });

          return invoiceItem;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Stripe', 'Failed to create invoice item', error);
    }
  }

  async createCreditNote(
    invoiceId: string,
    amount: number,
    reason: string,
    metadata?: Record<string, string>
  ): Promise<Stripe.CreditNote> {
    const logContext = {
      service: 'Stripe',
      method: 'createCreditNote',
      invoiceId,
      amount
    };

    logger.info({ ...logContext, msg: 'Creating credit note' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const creditNote = await this.stripe.creditNotes.create({
            invoice: invoiceId,
            amount,
            reason: 'product_unsatisfactory',
            memo: reason,
            metadata: metadata || {},
          });

          logger.info({
            ...logContext,
            msg: 'Credit note created',
            creditNoteId: creditNote.id
          });

          return creditNote;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Stripe', 'Failed to create credit note', error);
    }
  }

  async attachPaymentMethod(
    customerId: string,
    paymentMethodId: string
  ): Promise<Stripe.PaymentMethod> {
    const logContext = {
      service: 'Stripe',
      method: 'attachPaymentMethod',
      customerId,
      paymentMethodId
    };

    logger.info({ ...logContext, msg: 'Attaching payment method' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const paymentMethod = await this.stripe.paymentMethods.attach(
            paymentMethodId,
            { customer: customerId }
          );

          await this.stripe.customers.update(customerId, {
            invoice_settings: {
              default_payment_method: paymentMethodId,
            },
          });

          logger.info({
            ...logContext,
            msg: 'Payment method attached and set as default'
          });

          return paymentMethod;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Stripe', 'Failed to attach payment method', error);
    }
  }

  async getUpcomingInvoice(customerId: string): Promise<Stripe.Invoice> {
    const logContext = {
      service: 'Stripe',
      method: 'getUpcomingInvoice',
      customerId
    };

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const invoice = await this.stripe.invoices.retrieveUpcoming({
            customer: customerId,
          });

          logger.info({
            ...logContext,
            msg: 'Upcoming invoice retrieved',
            amount: invoice.amount_due
          });

          return invoice;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async listInvoices(
    customerId: string,
    limit: number = 10
  ): Promise<Stripe.Invoice[]> {
    const logContext = {
      service: 'Stripe',
      method: 'listInvoices',
      customerId
    };

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const invoices = await this.stripe.invoices.list({
            customer: customerId,
            limit,
          });

          logger.info({
            ...logContext,
            msg: 'Invoices retrieved',
            count: invoices.data.length
          });

          return invoices.data;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  verifyWebhookSignature(
    payload: string | Buffer,
    signature: string
  ): Stripe.Event {
    if (!config.stripe.webhookSecret) {
      throw new Error('Stripe webhook secret is not configured');
    }

    try {
      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        config.stripe.webhookSecret
      );

      logger.info({
        service: 'Stripe',
        method: 'verifyWebhookSignature',
        eventType: event.type,
        eventId: event.id
      });

      return event;
    } catch (error) {
      logger.error({
        service: 'Stripe',
        method: 'verifyWebhookSignature',
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ValidationError('Invalid webhook signature');
    }
  }

  async handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
    logger.info({
      service: 'Stripe',
      method: 'handleInvoicePaid',
      invoiceId: invoice.id,
      customerId: invoice.customer,
      amount: invoice.amount_paid
    });
  }

  async handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    logger.warn({
      service: 'Stripe',
      method: 'handlePaymentFailed',
      invoiceId: invoice.id,
      customerId: invoice.customer,
      amount: invoice.amount_due
    });
  }

  async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    logger.info({
      service: 'Stripe',
      method: 'handleSubscriptionUpdated',
      subscriptionId: subscription.id,
      status: subscription.status
    });
  }

  private getNextMonday(): number {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
    const nextMonday = new Date(now);
    nextMonday.setDate(now.getDate() + daysUntilMonday);
    nextMonday.setHours(0, 0, 0, 0);
    return Math.floor(nextMonday.getTime() / 1000);
  }

  getCircuitBreakerState(): string {
    return this.circuitBreaker.getState();
  }
}

export const stripeBillingService = new StripeBillingService();
