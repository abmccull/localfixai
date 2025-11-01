/**
 * AWS CloudWatch Integration Service
 *
 * NOTE: This service requires the following npm packages to be installed:
 * - @aws-sdk/client-cloudwatch
 * - @aws-sdk/client-cloudwatch-logs
 *
 * Install with:
 * npm install @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs
 */

import {
  CloudWatchClient,
  PutMetricDataCommand,
  PutMetricDataInput,
  MetricDatum,
  StandardUnit,
} from '@aws-sdk/client-cloudwatch';

import {
  CloudWatchLogsClient,
  CreateLogGroupCommand,
  CreateLogStreamCommand,
  PutLogEventsCommand,
  InputLogEvent,
} from '@aws-sdk/client-cloudwatch-logs';

import logger from '../../utils/logger';

/**
 * Metric names for CloudWatch custom metrics
 */
export enum MetricName {
  API_LATENCY = 'APILatency',
  SLOT_RENDER_LATENCY = 'SlotRenderLatency',
  BOOKING_SUCCESS_RATE = 'BookingSuccessRate',
  CARD_CTR = 'CardCTR',
  DISCOVERY_PRECISION = 'DiscoveryPrecision',
  DISCOVERY_RECALL = 'DiscoveryRecall',
  EXTERNAL_API_ERROR = 'ExternalAPIError',
  ERROR_RATE = 'ErrorRate',
  REQUEST_COUNT = 'RequestCount',
  RESPONSE_TIME = 'ResponseTime',
}

/**
 * Alarm thresholds
 */
export const ALARM_THRESHOLDS = {
  API_LATENCY_CRITICAL: 200, // ms
  SLOT_RENDER_CRITICAL: 500, // ms
  BOOKING_SUCCESS_WARNING: 85, // %
  ERROR_RATE_CRITICAL: 1, // %
  EXTERNAL_API_FAILURE_WARNING: 5, // count per 5 min
};

/**
 * CloudWatch service for metrics and logging
 */
class CloudWatchService {
  private cloudWatchClient: CloudWatchClient;
  private logsClient: CloudWatchLogsClient;
  private namespace: string;
  private logGroupName: string;
  private enabled: boolean;

  constructor() {
    const region = process.env.AWS_REGION || 'us-east-1';
    this.namespace = process.env.CLOUDWATCH_NAMESPACE || 'LocalFix.ai';
    this.logGroupName = process.env.CLOUDWATCH_LOG_GROUP || '/localfix/analytics';
    this.enabled = process.env.CLOUDWATCH_ENABLED === 'true';

    this.cloudWatchClient = new CloudWatchClient({ region });
    this.logsClient = new CloudWatchLogsClient({ region });

    if (this.enabled) {
      logger.info('CloudWatch integration initialized', {
        namespace: this.namespace,
        logGroup: this.logGroupName,
        region,
      });
    } else {
      logger.info('CloudWatch integration disabled');
    }
  }

  /**
   * Publish a custom metric to CloudWatch
   */
  async publishMetric(
    metricName: MetricName | string,
    value: number,
    unit: StandardUnit = StandardUnit.None,
    dimensions?: Record<string, string>
  ): Promise<void> {
    if (!this.enabled) {
      logger.debug('CloudWatch disabled, skipping metric publish', { metricName, value });
      return;
    }

    try {
      const metricData: MetricDatum = {
        MetricName: metricName,
        Value: value,
        Unit: unit,
        Timestamp: new Date(),
      };

      // Add dimensions if provided
      if (dimensions) {
        metricData.Dimensions = Object.entries(dimensions).map(([name, value]) => ({
          Name: name,
          Value: value,
        }));
      }

      const input: PutMetricDataInput = {
        Namespace: this.namespace,
        MetricData: [metricData],
      };

      const command = new PutMetricDataCommand(input);
      await this.cloudWatchClient.send(command);

      logger.debug('CloudWatch metric published', {
        metricName,
        value,
        unit,
        dimensions,
      });
    } catch (error) {
      logger.error('Failed to publish CloudWatch metric', {
        error: error instanceof Error ? error.message : 'Unknown error',
        metricName,
        value,
      });
    }
  }

  /**
   * Publish multiple metrics in a batch
   */
  async publishMetricsBatch(
    metrics: Array<{
      metricName: MetricName | string;
      value: number;
      unit?: StandardUnit;
      dimensions?: Record<string, string>;
    }>
  ): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      const metricData: MetricDatum[] = metrics.map((metric) => {
        const datum: MetricDatum = {
          MetricName: metric.metricName,
          Value: metric.value,
          Unit: metric.unit || StandardUnit.None,
          Timestamp: new Date(),
        };

        if (metric.dimensions) {
          datum.Dimensions = Object.entries(metric.dimensions).map(([name, value]) => ({
            Name: name,
            Value: value,
          }));
        }

        return datum;
      });

      const input: PutMetricDataInput = {
        Namespace: this.namespace,
        MetricData: metricData,
      };

      const command = new PutMetricDataCommand(input);
      await this.cloudWatchClient.send(command);

      logger.debug('CloudWatch metrics batch published', {
        count: metrics.length,
      });
    } catch (error) {
      logger.error('Failed to publish CloudWatch metrics batch', {
        error: error instanceof Error ? error.message : 'Unknown error',
        count: metrics.length,
      });
    }
  }

  /**
   * Publish API latency metric
   */
  async publishAPILatency(endpoint: string, latencyMs: number): Promise<void> {
    await this.publishMetric(
      MetricName.API_LATENCY,
      latencyMs,
      StandardUnit.Milliseconds,
      { Endpoint: endpoint }
    );
  }

  /**
   * Publish slot render latency metric
   */
  async publishSlotRenderLatency(latencyMs: number): Promise<void> {
    await this.publishMetric(
      MetricName.SLOT_RENDER_LATENCY,
      latencyMs,
      StandardUnit.Milliseconds
    );

    // Check critical threshold
    if (latencyMs > ALARM_THRESHOLDS.SLOT_RENDER_CRITICAL) {
      logger.error('CRITICAL: Slot render latency exceeded threshold', {
        latency: latencyMs,
        threshold: ALARM_THRESHOLDS.SLOT_RENDER_CRITICAL,
      });
    }
  }

  /**
   * Publish booking success rate metric
   */
  async publishBookingSuccessRate(rate: number, providerId?: string): Promise<void> {
    const dimensions: Record<string, string> = {};
    if (providerId) {
      dimensions.ProviderId = providerId;
    }

    await this.publishMetric(
      MetricName.BOOKING_SUCCESS_RATE,
      rate,
      StandardUnit.Percent,
      dimensions
    );

    // Check warning threshold
    if (rate < ALARM_THRESHOLDS.BOOKING_SUCCESS_WARNING) {
      logger.warn('WARNING: Booking success rate below threshold', {
        rate,
        threshold: ALARM_THRESHOLDS.BOOKING_SUCCESS_WARNING,
        providerId,
      });
    }
  }

  /**
   * Publish CTR metric
   */
  async publishCTR(ctr: number, providerId?: string): Promise<void> {
    const dimensions: Record<string, string> = {};
    if (providerId) {
      dimensions.ProviderId = providerId;
    }

    await this.publishMetric(MetricName.CARD_CTR, ctr, StandardUnit.Percent, dimensions);
  }

  /**
   * Publish discovery precision metric
   */
  async publishDiscoveryPrecision(precision: number, category?: string): Promise<void> {
    const dimensions: Record<string, string> = {};
    if (category) {
      dimensions.Category = category;
    }

    await this.publishMetric(
      MetricName.DISCOVERY_PRECISION,
      precision,
      StandardUnit.Percent,
      dimensions
    );
  }

  /**
   * Publish discovery recall metric
   */
  async publishDiscoveryRecall(recall: number, category?: string): Promise<void> {
    const dimensions: Record<string, string> = {};
    if (category) {
      dimensions.Category = category;
    }

    await this.publishMetric(
      MetricName.DISCOVERY_RECALL,
      recall,
      StandardUnit.Percent,
      dimensions
    );
  }

  /**
   * Publish external API error
   */
  async publishExternalAPIError(provider: string): Promise<void> {
    await this.publishMetric(
      MetricName.EXTERNAL_API_ERROR,
      1,
      StandardUnit.Count,
      { Provider: provider }
    );
  }

  /**
   * Publish error rate metric
   */
  async publishErrorRate(errorRate: number, endpoint?: string): Promise<void> {
    const dimensions: Record<string, string> = {};
    if (endpoint) {
      dimensions.Endpoint = endpoint;
    }

    await this.publishMetric(MetricName.ERROR_RATE, errorRate, StandardUnit.Percent, dimensions);

    // Check critical threshold
    if (errorRate > ALARM_THRESHOLDS.ERROR_RATE_CRITICAL) {
      logger.error('CRITICAL: Error rate exceeded threshold', {
        errorRate,
        threshold: ALARM_THRESHOLDS.ERROR_RATE_CRITICAL,
        endpoint,
      });
    }
  }

  /**
   * Create CloudWatch log group
   */
  async createLogGroup(): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      const command = new CreateLogGroupCommand({
        logGroupName: this.logGroupName,
      });

      await this.logsClient.send(command);
      logger.info('CloudWatch log group created', { logGroup: this.logGroupName });
    } catch (error: any) {
      if (error.name === 'ResourceAlreadyExistsException') {
        logger.debug('CloudWatch log group already exists', { logGroup: this.logGroupName });
      } else {
        logger.error('Failed to create CloudWatch log group', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }
  }

  /**
   * Create CloudWatch log stream
   */
  async createLogStream(streamName: string): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      const command = new CreateLogStreamCommand({
        logGroupName: this.logGroupName,
        logStreamName: streamName,
      });

      await this.logsClient.send(command);
      logger.info('CloudWatch log stream created', { stream: streamName });
    } catch (error: any) {
      if (error.name === 'ResourceAlreadyExistsException') {
        logger.debug('CloudWatch log stream already exists', { stream: streamName });
      } else {
        logger.error('Failed to create CloudWatch log stream', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }
  }

  /**
   * Send log events to CloudWatch Logs
   */
  async sendLogEvents(streamName: string, events: InputLogEvent[]): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      const command = new PutLogEventsCommand({
        logGroupName: this.logGroupName,
        logStreamName: streamName,
        logEvents: events,
      });

      await this.logsClient.send(command);
    } catch (error) {
      logger.error('Failed to send log events to CloudWatch', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stream: streamName,
      });
    }
  }

  /**
   * Get dashboard configuration JSON
   * This can be used to create CloudWatch dashboards programmatically or manually
   */
  getDashboardConfig(): any {
    return {
      widgets: [
        {
          type: 'metric',
          properties: {
            metrics: [
              [this.namespace, MetricName.API_LATENCY, { stat: 'Average' }],
              ['...', { stat: 'p95' }],
              ['...', { stat: 'p99' }],
            ],
            period: 300,
            stat: 'Average',
            region: process.env.AWS_REGION || 'us-east-1',
            title: 'API Latency',
            yAxis: { left: { label: 'Milliseconds' } },
          },
        },
        {
          type: 'metric',
          properties: {
            metrics: [[this.namespace, MetricName.SLOT_RENDER_LATENCY, { stat: 'Average' }]],
            period: 300,
            stat: 'Average',
            region: process.env.AWS_REGION || 'us-east-1',
            title: 'Slot Render Latency',
            yAxis: { left: { label: 'Milliseconds' } },
            annotations: {
              horizontal: [
                {
                  value: ALARM_THRESHOLDS.SLOT_RENDER_CRITICAL,
                  label: 'Critical Threshold',
                  color: '#FF0000',
                },
              ],
            },
          },
        },
        {
          type: 'metric',
          properties: {
            metrics: [[this.namespace, MetricName.BOOKING_SUCCESS_RATE, { stat: 'Average' }]],
            period: 300,
            stat: 'Average',
            region: process.env.AWS_REGION || 'us-east-1',
            title: 'Booking Success Rate',
            yAxis: { left: { label: 'Percent' } },
            annotations: {
              horizontal: [
                {
                  value: ALARM_THRESHOLDS.BOOKING_SUCCESS_WARNING,
                  label: 'Target',
                  color: '#FFA500',
                },
              ],
            },
          },
        },
        {
          type: 'metric',
          properties: {
            metrics: [
              [this.namespace, MetricName.DISCOVERY_PRECISION, { stat: 'Average' }],
              [this.namespace, MetricName.DISCOVERY_RECALL, { stat: 'Average' }],
            ],
            period: 300,
            stat: 'Average',
            region: process.env.AWS_REGION || 'us-east-1',
            title: 'Discovery Metrics',
            yAxis: { left: { label: 'Percent' } },
          },
        },
        {
          type: 'metric',
          properties: {
            metrics: [[this.namespace, MetricName.CARD_CTR, { stat: 'Average' }]],
            period: 300,
            stat: 'Average',
            region: process.env.AWS_REGION || 'us-east-1',
            title: 'Card Click-Through Rate',
            yAxis: { left: { label: 'Percent' } },
          },
        },
        {
          type: 'metric',
          properties: {
            metrics: [[this.namespace, MetricName.ERROR_RATE, { stat: 'Average' }]],
            period: 300,
            stat: 'Average',
            region: process.env.AWS_REGION || 'us-east-1',
            title: 'Error Rate',
            yAxis: { left: { label: 'Percent' } },
            annotations: {
              horizontal: [
                {
                  value: ALARM_THRESHOLDS.ERROR_RATE_CRITICAL,
                  label: 'Critical',
                  color: '#FF0000',
                },
              ],
            },
          },
        },
      ],
    };
  }

  /**
   * Get alarm configurations
   * This can be used to create CloudWatch alarms
   */
  getAlarmConfigs(): any[] {
    return [
      {
        AlarmName: 'LocalFix-APILatency-Critical',
        MetricName: MetricName.API_LATENCY,
        Namespace: this.namespace,
        Statistic: 'Average',
        Period: 300,
        EvaluationPeriods: 2,
        Threshold: ALARM_THRESHOLDS.API_LATENCY_CRITICAL,
        ComparisonOperator: 'GreaterThanThreshold',
        TreatMissingData: 'notBreaching',
      },
      {
        AlarmName: 'LocalFix-SlotRender-Critical',
        MetricName: MetricName.SLOT_RENDER_LATENCY,
        Namespace: this.namespace,
        Statistic: 'Average',
        Period: 300,
        EvaluationPeriods: 2,
        Threshold: ALARM_THRESHOLDS.SLOT_RENDER_CRITICAL,
        ComparisonOperator: 'GreaterThanThreshold',
        TreatMissingData: 'notBreaching',
      },
      {
        AlarmName: 'LocalFix-BookingSuccess-Warning',
        MetricName: MetricName.BOOKING_SUCCESS_RATE,
        Namespace: this.namespace,
        Statistic: 'Average',
        Period: 900,
        EvaluationPeriods: 3,
        Threshold: ALARM_THRESHOLDS.BOOKING_SUCCESS_WARNING,
        ComparisonOperator: 'LessThanThreshold',
        TreatMissingData: 'notBreaching',
      },
      {
        AlarmName: 'LocalFix-ErrorRate-Critical',
        MetricName: MetricName.ERROR_RATE,
        Namespace: this.namespace,
        Statistic: 'Average',
        Period: 300,
        EvaluationPeriods: 2,
        Threshold: ALARM_THRESHOLDS.ERROR_RATE_CRITICAL,
        ComparisonOperator: 'GreaterThanThreshold',
        TreatMissingData: 'notBreaching',
      },
      {
        AlarmName: 'LocalFix-ExternalAPIFailure-Warning',
        MetricName: MetricName.EXTERNAL_API_ERROR,
        Namespace: this.namespace,
        Statistic: 'Sum',
        Period: 300,
        EvaluationPeriods: 1,
        Threshold: ALARM_THRESHOLDS.EXTERNAL_API_FAILURE_WARNING,
        ComparisonOperator: 'GreaterThanThreshold',
        TreatMissingData: 'notBreaching',
      },
    ];
  }
}

export default new CloudWatchService();
