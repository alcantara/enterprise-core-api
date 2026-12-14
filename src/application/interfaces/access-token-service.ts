export interface AccessTokenClaims {
  readonly userId: string;
  readonly sessionId: string;
  readonly expiresAt: Date;
}
export interface AccessTokenService {
  sign(input: { userId: string; sessionId: string }): Promise<string>;
  verify(token: string): Promise<AccessTokenClaims>;
}
