import type { Channel, ChannelModel, ConsumeMessage } from "amqplib";
import { connect } from "amqplib";
import type { Logger } from "pino";
import type { JobQueue } from "@/application/interfaces/job-queue.js";
import type { JobRepository } from "@/application/interfaces/job-repository.js";

const DEFAULT_EXCHANGE = "jobs";
const DEFAULT_QUEUE = "jobs";

export class RabbitMqJobQueue implements JobQueue {
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private readonly url: string;
  private readonly jobs: JobRepository;
  private readonly logger: Pick<Logger, "error" | "warn" | "info" | "debug">;

  constructor(
    url: string,
    jobs: JobRepository,
    logger?: Pick<Logger, "error" | "warn" | "info" | "debug">,
  ) {
    this.url = url;
    this.jobs = jobs;
    this.logger = logger ?? ({} as Pick<Logger, "error" | "warn" | "info" | "debug">);
  }

  private async ensureConnected(): Promise<void> {
    if (!this.connection) {
      this.connection = await connect(this.url);
      this.channel = await this.connection.createChannel();
      await this.channel.assertExchange(DEFAULT_EXCHANGE, "topic", { durable: true });
      await this.channel.assertQueue(DEFAULT_QUEUE, { durable: true });
      await this.channel.bindQueue(DEFAULT_QUEUE, DEFAULT_EXCHANGE, "#");
      this.logger.info("RabbitMQ connected");
    }
  }

  async enqueue(type: string, payload: Record<string, unknown>): Promise<void> {
    await this.ensureConnected();
    await this.jobs.enqueue(type, payload);
    const message = Buffer.from(JSON.stringify({ type, payload }));
    await this.channel!.publish(DEFAULT_EXCHANGE, type, message, { persistent: true });
    this.logger.debug({ type }, "Job enqueued");
  }

  async startConsuming(
    handler: (type: string, payload: Record<string, unknown>) => Promise<void>,
  ): Promise<void> {
    await this.ensureConnected();
    this.logger.info({ queue: DEFAULT_QUEUE }, "Starting RabbitMQ consumer");
    await this.channel!.consume(DEFAULT_QUEUE, async (msg: ConsumeMessage | null) => {
      if (!msg) return;
      try {
        const content = JSON.parse(msg.content.toString()) as {
          type: string;
          payload: Record<string, unknown>;
        };
        await handler(content.type, content.payload);
        this.channel!.ack(msg);
      } catch (error) {
        this.logger.error({ err: error }, "Job processing failed, nacking");
        this.channel!.nack(msg, false, false);
      }
    });
  }

  async close(): Promise<void> {
    if (this.channel) {
      await this.channel.close();
      this.channel = null;
    }
    if (this.connection) {
      await this.connection.close();
      this.connection = null;
    }
  }
}
