import { Notification, User } from '../models';
import { emitToUser } from './socketService';
import { sendEmail } from './emailService';

interface CreateNotificationInput {
  userId: string;
  eventType: string;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
  sendEmailNotification?: boolean;
}

export const createNotification = async (input: CreateNotificationInput): Promise<void> => {
  const notification = await Notification.create({
    userId: input.userId,
    eventType: input.eventType,
    title: input.title,
    message: input.message,
    link: input.link,
    metadata: input.metadata,
  });

  emitToUser(input.userId, 'notification:new', {
    id: notification._id,
    eventType: notification.eventType,
    title: notification.title,
    message: notification.message,
    link: notification.link,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
  });

  if (input.sendEmailNotification) {
    const user = await User.findById(input.userId).select('email fullName notificationPreferences');
    if (user && user.notificationPreferences?.email !== false) {
      await sendEmail({
        to: user.email,
        subject: `[TalentSphere AI] ${input.title}`,
        html: `<p>Hello ${user.fullName},</p><p>${input.message}</p><p>Regards,<br/>TalentSphere AI Team</p>`,
        text: `${input.title}\n\n${input.message}`,
      });
    }
  }
};
