import type { EmailProvider } from "@/application/interfaces/email-provider.js";
import type { Repositories } from "@/application/interfaces/repositories.js";
import type { JobHandler } from "@/application/services/job-worker.service.js";

export function createJobHandlers(deps: {
  repositories: Repositories;
  email: EmailProvider;
}): Record<string, JobHandler> {
  const { repositories, email } = deps;
  return {
    "notification.email": async (payload) => {
      const notificationId = payload["notificationId"];
      if (typeof notificationId !== "string")
        throw new Error("notification.email job missing notificationId");
      const notification = await repositories.notifications.findNotificationById(notificationId);
      if (!notification) throw new Error(`Notification ${notificationId} not found`);
      const delivery =
        await repositories.notifications.findDeliveryByNotificationId(notificationId);
      const attempts = (delivery?.attempts ?? 0) + 1;
      try {
        const result = await email.send({
          to: notification.recipientEmail,
          subject: notification.title,
          text: notification.body,
        });
        if (delivery)
          await repositories.notifications.updateDelivery(delivery.id, {
            status: "SENT",
            providerRef: result.id,
            attempts,
            sentAt: new Date(),
            error: null,
          });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (delivery)
          await repositories.notifications.updateDelivery(delivery.id, {
            status: "FAILED",
            attempts,
            error: message,
          });
        throw error;
      }
    },
    "auth.purge_expired": async () => {
      const now = new Date();
      await repositories.authTokens.purgeExpired(now);
      await repositories.sessions.purgeExpired(new Date(now.getTime() - 30 * 86400000));
    },
  };
}
