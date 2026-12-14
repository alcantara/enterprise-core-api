import type { EmailProvider, OutgoingEmail } from "@/application/interfaces/email-provider.js";
import { newId } from "@/shared/utils/crypto-token.js";

export interface InfoLogger {
  info(obj: unknown, msg?: string): void;
}

export class ConsoleEmailProvider implements EmailProvider {
  constructor(
    private readonly logger: InfoLogger,
    private readonly from: string,
  ) {}
  async send(email: OutgoingEmail): Promise<{ id: string }> {
    const id = `console-${newId()}`;
    this.logger.info(
      { id, from: this.from, to: email.to, subject: email.subject, text: email.text },
      "email.send (console provider, development only)",
    );
    return { id };
  }
}
