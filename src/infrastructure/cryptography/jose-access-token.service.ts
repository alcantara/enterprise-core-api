import { jwtVerify, SignJWT } from "jose";
import type {
  AccessTokenClaims,
  AccessTokenService,
} from "@/application/interfaces/access-token-service.js";
import { InvalidTokenException } from "@/domain/exceptions/auth.exceptions.js";

export class JoseAccessTokenService implements AccessTokenService {
  private readonly secret: Uint8Array;
  constructor(
    secret: string,
    private readonly opts: { issuer: string; audience: string; expiresIn: string },
  ) {
    this.secret = new TextEncoder().encode(secret);
  }
  async sign(input: { userId: string; sessionId: string }): Promise<string> {
    return new SignJWT({ sid: input.sessionId, typ: "access" })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(input.userId)
      .setIssuer(this.opts.issuer)
      .setAudience(this.opts.audience)
      .setIssuedAt()
      .setExpirationTime(this.opts.expiresIn)
      .sign(this.secret);
  }
  async verify(token: string): Promise<AccessTokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        issuer: this.opts.issuer,
        audience: this.opts.audience,
        algorithms: ["HS256"],
      });
      const userId = payload.sub;
      const sessionId = payload["sid"];
      const exp = payload["exp"];
      if (
        typeof userId !== "string" ||
        typeof sessionId !== "string" ||
        typeof exp !== "number" ||
        payload["typ"] !== "access"
      ) {
        throw new InvalidTokenException("INVALID_ACCESS_TOKEN");
      }
      return { userId, sessionId, expiresAt: new Date(exp * 1000) };
    } catch (error) {
      if (error instanceof InvalidTokenException) throw error;
      throw new InvalidTokenException("INVALID_ACCESS_TOKEN");
    }
  }
}
