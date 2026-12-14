export interface OutgoingEmail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}
export interface EmailProvider {
  send(email: OutgoingEmail): Promise<{ id: string }>;
}
