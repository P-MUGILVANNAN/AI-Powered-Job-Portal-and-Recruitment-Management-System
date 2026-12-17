import { Request, Response } from 'express';
import { Notification, User } from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getNotifications = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '15', 10)));

  const query = { userId: req.user!.id, status: 'active' };
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(query),
    Notification.countDocuments({ ...query, isRead: false }),
  ]);

  return sendSuccess(
    res,
    { notifications, unreadCount },
    'Notifications retrieved',
    200,
    buildPagination(page, limit, total)
  );
});

export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user!.id },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
  if (!notif) throw new AppError('Notification not found', 404, 'NOT_FOUND');
  return sendSuccess(res, notif, 'Notification marked as read');
});

export const markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
  await Notification.updateMany(
    { userId: req.user!.id, isRead: false },
    { isRead: true, readAt: new Date() }
  );
  return sendSuccess(res, null, 'All notifications marked as read');
});

export const deleteNotification = asyncHandler(async (req: Request, res: Response) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user!.id },
    { status: 'deleted' }
  );
  return sendSuccess(res, null, 'Notification deleted');
});

export const updateNotificationPreferences = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { notificationPreferences: req.body },
    { new: true }
  ).select('notificationPreferences');
  return sendSuccess(res, user?.notificationPreferences, 'Notification preferences updated');
});
