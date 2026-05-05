import deactivateInactiveAccounts from './deactivate-inactive-accounts.js';
import dailyPfPlanReminder from './daily-pf-plan-reminder.js';
import newNonSubscriberUsersReminder from './new-non-subscriber-users-reminder.js';
import newSubscriberUsersReminder from './new-subscriber-users-reminder.js';
import encryptKeyRotation from './encrypt-key-rotation.js';
import meetingReminder from './meeting-reminder.js';
import cleanupApiLogs from './cleanup-api-logs.js';
import cleanupExpiredMeeting from './cleanup-expired-meeting.js';
import syncSendgridContactJobs from './sync-sendgrid-contact-jobs.js';
import pollMeetingTranscription from './poll-meeting-transcription.js';
import reconcileChimeMediaPipelines from './reconcile-chime-media-pipelines.js';

export default (container) => [
    deactivateInactiveAccounts(container),
    dailyPfPlanReminder(container),
    newNonSubscriberUsersReminder(container),
    newSubscriberUsersReminder(container),
    newSubscriberUsersReminder(container),
    encryptKeyRotation(container),
    meetingReminder(container),
    cleanupApiLogs(container),
    cleanupExpiredMeeting(container),
    syncSendgridContactJobs(container),
    pollMeetingTranscription(container),
    reconcileChimeMediaPipelines(container),
];
