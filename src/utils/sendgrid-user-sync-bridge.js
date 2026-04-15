let syncUserIds = null;

export function setSendgridMarketingListSyncDelegate(fn) {
    syncUserIds = typeof fn === 'function' ? fn : null;
}

export function notifyUserIdsForSendgridSync(userIds) {
    if (!syncUserIds || !userIds?.length) {
        return;
    }
    Promise.resolve(syncUserIds(userIds)).catch((err) => {
        console.error('SendGrid marketing list sync delegate failed.', err);
    });
}
