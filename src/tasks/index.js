import deactivateInactiveAccounts from './deactivate-inactive-accounts.js';
import scanPfPlanRetentionPeriod from './scan-pf-plan-retention-period.js';
import dailyPfPlanReminder from './daily-pf-plan-reminder.js';
import newNonSubscriberUsersReminder from './new-non-subscriber-users-reminder.js';
import newSubscriberUsersReminder from './new-subscriber-users-reminder.js';
import encryptKeyRotation from './encrypt-key-rotation.js';
import meetingReminder from './meeting-reminder.js';
import cleanupApiLogs from './cleanup-api-logs.js';
import cleanupExpiredMeeting from './cleanup-expired-meeting.js';

export default (container) => [
    deactivateInactiveAccounts(container),
    // scanPfPlanRetentionPeriod(container),
    dailyPfPlanReminder(container),
    newNonSubscriberUsersReminder(container),
    newSubscriberUsersReminder(container),
    newSubscriberUsersReminder(container),
    encryptKeyRotation(container),
    meetingReminder(container),
    cleanupApiLogs(container),
    cleanupExpiredMeeting(container),
];
