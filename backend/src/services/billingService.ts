import pool from '../config/database';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-10-29.clover',
});

interface PaginationOptions {
  page: number;
  limit: number;
}

class BillingService {
  async getInvoices(providerId: string, options: PaginationOptions): Promise<any> {
    const { page, limit } = options;
    const offset = (page - 1) * limit;

    const query = `
      SELECT * FROM invoices
      WHERE provider_id = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await pool.query(query, [providerId, limit, offset]);

    const countResult = await pool.query(
      'SELECT COUNT(*) FROM invoices WHERE provider_id = $1',
      [providerId]
    );

    const total = parseInt(countResult.rows[0].count, 10);

    return {
      data: result.rows,
      total,
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getInvoiceById(id: string, providerId: string): Promise<any> {
    const result = await pool.query(
      'SELECT * FROM invoices WHERE id = $1 AND provider_id = $2',
      [id, providerId]
    );

    if (result.rows.length === 0) {
      throw new Error('Invoice not found or unauthorized');
    }

    return result.rows[0];
  }

  async downloadInvoice(id: string, providerId: string): Promise<Buffer> {
    const invoice = await this.getInvoiceById(id, providerId);

    // This would generate a PDF
    // For now, return a simple buffer
    const pdfContent = `Invoice ${invoice.id}\nAmount: $${invoice.amount}\n`;

    return Buffer.from(pdfContent);
  }

  async getPaymentMethods(providerId: string): Promise<any[]> {
    // Get provider's Stripe customer ID
    const providerResult = await pool.query(
      'SELECT billing FROM provider_orgs WHERE id = $1',
      [providerId]
    );

    if (providerResult.rows.length === 0) {
      throw new Error('Provider not found');
    }

    const stripeCustomerId = providerResult.rows[0].billing?.stripeCustomerId;

    if (!stripeCustomerId) {
      return [];
    }

    const paymentMethods = await stripe.paymentMethods.list({
      customer: stripeCustomerId,
      type: 'card',
    });

    return paymentMethods.data;
  }

  async addPaymentMethod(providerId: string, paymentMethodId: string): Promise<any> {
    // Get provider's Stripe customer ID
    const providerResult = await pool.query(
      'SELECT billing FROM provider_orgs WHERE id = $1',
      [providerId]
    );

    if (providerResult.rows.length === 0) {
      throw new Error('Provider not found');
    }

    const stripeCustomerId = providerResult.rows[0].billing?.stripeCustomerId;

    if (!stripeCustomerId) {
      throw new Error('Stripe customer not found');
    }

    const paymentMethod = await stripe.paymentMethods.attach(paymentMethodId, {
      customer: stripeCustomerId,
    });

    return paymentMethod;
  }

  async setDefaultPaymentMethod(providerId: string, paymentMethodId: string): Promise<void> {
    // Get provider's Stripe customer ID
    const providerResult = await pool.query(
      'SELECT billing FROM provider_orgs WHERE id = $1',
      [providerId]
    );

    if (providerResult.rows.length === 0) {
      throw new Error('Provider not found');
    }

    const stripeCustomerId = providerResult.rows[0].billing?.stripeCustomerId;

    if (!stripeCustomerId) {
      throw new Error('Stripe customer not found');
    }

    await stripe.customers.update(stripeCustomerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });
  }

  async deletePaymentMethod(providerId: string, paymentMethodId: string): Promise<void> {
    // Verify the payment method belongs to this provider
    const paymentMethods = await this.getPaymentMethods(providerId);

    const paymentMethod = paymentMethods.find(pm => pm.id === paymentMethodId);

    if (!paymentMethod) {
      throw new Error('Payment method not found or unauthorized');
    }

    await stripe.paymentMethods.detach(paymentMethodId);
  }

  async getCredits(providerId: string): Promise<any[]> {
    const result = await pool.query(
      `SELECT * FROM lead_credits
       WHERE provider_id = $1
       ORDER BY created_at DESC`,
      [providerId]
    );

    return result.rows;
  }

  async requestCredit(providerId: string, leadId: string, amount: number, reason: string): Promise<any> {
    const result = await pool.query(
      `INSERT INTO lead_credits (provider_id, lead_id, amount, reason, status, created_at)
       VALUES ($1, $2, $3, $4, 'pending', NOW())
       RETURNING *`,
      [providerId, leadId, amount, reason]
    );

    return result.rows[0];
  }
}

export default new BillingService();
