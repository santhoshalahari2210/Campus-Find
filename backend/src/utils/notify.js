import Notification from '../models/Notification.js';
export const notify = (recipientId, type, message) => Notification.create({ recipientId, type, message });
