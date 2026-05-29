export const IS_PRODUCTION = process.env.APP_ENV === 'production';

export const DATE_FORMAT = 'yyyy-MM-dd';

export const DATETIME_FORMAT = 'yyyy-MM-dd HH:mm:ss';

export const DATE_YEAR_MONTH_FORMAT = 'yyyy-MM';

export const TIME_FORMAT = 'HH:mm:ss';

export const MONTHLY_PERIOD = 'monthly';

export const WEEKLY_PERIOD = 'weekly';

export const MONTHLY_PERIOD_UNIT = 'months';

export const WEEKLY_PERIOD_UNIT = 'days';

export const MONTHLY_PERIOD_LABEL_FORMAT = 'MMM';

export const WEEKLY_PERIOD_LABEL_FORMAT = 'MMM dd';

export const MONTHLY_RANGE_PERIOD = 11;

export const WEEKLY_RANGE_PERIOD = 6;

export const AUTH_TOKEN_EXPIRATION_IN_MINUTES = 60 * 8;

export const USER_ACCOUNT_TYPE_ID = 2;

export const ADMIN_ACCOUNT_TYPE_ID = 1;

export const FREE_USER_TYPE_ID = 1;

export const PREMIUM_USER_TYPE_ID = 2;

export const ACTIVE_STATUS_ID = 1;

export const INACTIVE_STATUS_ID = 2;

export const REPORT_DEFAULT_ITEMS = 50;

export const REPORT_DEFAULT_PAGE = 1;

export const NEARBY_PROVIDER_SEARCH_RADIUS_KM = 25;

export const KILOMETERS_PER_LATITUDE_DEGREE = 110.574;

export const KILOMETERS_PER_LONGITUDE_DEGREE = 111.32;

export const ALLOWED_PHOTO_TYPE = ['jpg', 'jpeg', 'png'];

export const ALLOWED_VIDEO_TYPE = ['mp4'];

export const ALLOWED_AUDIO_TYPE = ['m4a', 'flac', 'mp3', 'wav', 'aac'];

export const MAX_PHOTO_SIZE_IN_MB = 5;

export const MAX_VIDEO_SIZE_IN_MB = 150;

export const MAX_AUDIO_SIZE_IN_MB = 20;

export const OTP_RESEND_IN_SECONDS = 120;

export const OTP_EXPIRATION_IN_SECONDS = 3600;

export const EMAIL_CONFIRMATION_URL = `${process.env.APP_URL}/verification/email`;

export const WEB_RESET_PASSWORD_URL = `${process.env.WEB_URL}/reset-password`;

export const DEEPLINK_URL = process.env.DEEPLINK_URL;

export const DEEPLINK_URL_OPTIONS = {
    setup_account: {
        pid: 'account',
        c: 'setup_account',
        af_force_deeplink: true,
    },
    open_app: {
        pid: 'app',
        c: 'open_app',
        af_force_deeplink: true,
    },
};

export const APP_OPEN_URL = `${process.env.MOBILE_URL}/open`;

export const APP_RESET_PASSWORD_URL = `${process.env.MOBILE_URL}/forgot-password/reset`;

export const APP_SETUP_ACCOUNT_URL = `${process.env.MOBILE_URL}/account?email=`;

export const APP_SET_MEETING_URL = `${process.env.MOBILE_URL}/meeting`;

export const DEFAULT_RESET_PASSWORD_REQUEST_STATUS_ID = 1;

export const USED_RESET_PASSWORD_REQUEST_STATUS_ID = 3;

export const RESET_PASSWORD_EXPIRATION_IN_SECONDS = 3600;

export const USER_PHOTO_PATH = `${process.env.APP_ENV}/user-photo`;

export const USER_PHOTO_HEIGHT = 200;

export const USER_PHOTO_WIDTH = 200;

export const PRACTICE_PHOTO_PATH = `${process.env.APP_ENV}/practice-photo`;

export const PRACTICE_PHOTO_HEIGHT = 200;

export const PRACTICE_PHOTO_WIDTH = 200;

export const ASSET_URL = `${process.env.APP_URL}/api/assets`;

export const S3_OBJECT_URL = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.S3_REGION}.amazonaws.com`;

export const EXERCISE_PHOTO_PATH = `${process.env.APP_ENV}/exercises-photo`;

export const EXERCISE_VIDEO_PATH = `${process.env.APP_ENV}/exercises-video`;

export const EXERCISE_AUDIO_PATH = `${process.env.APP_ENV}/exercises-audio`;

export const ASSETS_ENDPOINT_EXPIRATION_IN_MINUTES = 60;

export const DRAFT_WORKOUT_STATUS_ID = 4;

export const PUBLISHED_WORKOUT_STATUS_ID = 5;

export const FAVORITE_WORKOUT_STATUS = true;

export const UNFAVORITE_WORKOUT_STATUS = false;

export const WORKOUT_PHOTO_PATH = `${process.env.APP_ENV}/workout-photo`;

export const DRAFT_PF_PLAN_STATUS_ID = 4;

export const PUBLISHED_PF_PLAN_STATUS_ID = 5;

export const PFPLAN_PHOTO_PATH = `${process.env.APP_ENV}/pf-plan-photo`;

export const PFPLAN_MEDIA_PATH = `${process.env.APP_ENV}/pf-plan-media`;

export const DRAFT_EDUCATION_STATUS_ID = 4;

export const PUBLISHED_EDUCATION_STATUS_ID = 5;

export const EDUCATION_PHOTO_PATH = `${process.env.APP_ENV}/education-photo`;

export const EDUCATION_MEDIA_PATH = `${process.env.APP_ENV}/education-media`;

export const FAVORITE_EDUCATION_STATUS = true;

export const UNFAVORITE_EDUCATION_STATUS = false;

export const FAVORITE_PF_PLAN_STATUS = true;

export const UNFAVORITE_PF_PLAN_STATUS = false;

export const NOTIFICATIONS = {
    WELCOME: 1,
    ACCOUNT_INACTIVE: 2,
    NEW_WORKOUT: 3,
    NEW_EDUCATION: 4,
    NEW_PF_PLAN: 5,
    DAILY_PF_PLAN_REMINDER: 6,
};

export const INACTIVE_ACCOUNT_PERIOD_IN_DAYS = 30;

export const PF_PLAN_PROGRESS_RETENTION_PERION_IN_DAYS = 30;

export const SYSTEM_AUDITS = {
    CREATE_ACCOUNT: 1,
    UPDATE_ACCOUNT: 2,
    REMOVE_ACCOUNT: 3,
    SEND_INVITE: 4,
    FORGOT_PASSWORD: 5,
    RESET_PASSWORD: 6,
    CHANGE_PASSWORD: 7,
    SETUP_PASSWORD: 8,
    CREATE_EXERCISE: 9,
    UPDATE_EXERCISE: 10,
    REMOVE_EXERCISE: 11,
    CREATE_WORKOUT: 12,
    UPDATE_WORKOUT: 13,
    REMOVE_WORKOUT: 14,
    CREATE_PF_PLAN: 15,
    UPDATE_PF_PLAN: 16,
    REMOVE_PF_PLAN: 17,
    CREATE_EDUCATION: 18,
    UPDATE_EDUCATION: 19,
    REMOVE_EDUCATION: 20,
    REMOVE_SUBSCRIPTION: 21,
    CREATE_SUBSCRIPTION_PAYMENT: 22,
    SUBSCRIBE: 23,
    UPDATE_PF_PLAN_PROGRESS: 24,
    LOGIN: 25,
    SUBMIT_SURVEY: 26,
    ADD_FAVORITE_WORKOUT: 27,
    REMOVE_FAVORITE_WORKOUT: 28,
    ADD_FAVORITE_PF_PLAN: 29,
    REMOVE_FAVORITE_PF_PLAN: 30,
    ADD_FAVORITE_EDUCATION: 31,
    REMOVE_FAVORITE_EDUCATION: 32,
    REGISTER: 33,
    SELECT_PF_PLAN: 34,
    DESELECT_PF_PLAN: 35,
    DUPLICATE_PF_PLAN: 36,
    CREATE_AVAILABILITY: 37,
    UPDATE_AVAILABILITY: 38,
    REMOVE_AVAILABILITY: 39,
    CREATE_SCHEDULE: 40,
    UPDATE_SCHEDULE: 41,
    REMOVE_SCHEDULE: 42,
    CREATE_MEETING: 43,
    UPDATE_MEETING: 44,
    REMOVE_MEETING: 45,
    CANCEL_MEETING: 46,
    COMPLETE_MEETING: 47,
    DRAFT_MEETING: 48,
    REFUND_MEETING: 77,
    CREATE_ADMIN: 49,
    UPDATE_ADMIN: 50,
    REMOVE_ADMIN: 51,
    CREATE_PROVIDER: 52,
    UPDATE_PROVIDER: 53,
    REMOVE_PROVIDER: 54,
    CHANGE_PASSWORD_ACCOUNT: 55,
    JOIN_MEETING: 56,
    CREATE_BLADDER_DIARY: 57,
    UPDATE_BLADDER_DIARY: 58,
    REMOVE_BLADDER_DIARY: 59,
    CREATE_BOWEL_DIARY: 60,
    UPDATE_BOWEL_DIARY: 61,
    REMOVE_BOWEL_DIARY: 62,
    UPDATE_USER_TOOLS: 63,
    VIEW_BLADDER_DIARY: 64,
    VIEW_BOWEL_DIARY: 65,
    LIST_BLADDER_DIARY: 66,
    LIST_BOWEL_DIARY: 67,
    CREATE_CUSTOM_FORM: 68,
    UPDATE_CUSTOM_FORM: 69,
    REMOVE_CUSTOM_FORM: 70,
    CREATE_PROMO_CODE: 71,
    UPDATE_PROMO_CODE: 72,
    REMOVE_PROMO_CODE: 73,
    CLAIM_PROMO_CODE: 74,
    REMOVE_PF_PLAN_DAILY: 75,
    REORDER_PF_PLAN_DAILIES: 76,
};

export const CONTACT_SUPPORT_NAME = process.env.SUPPORT_NAME;

export const CONTACT_SUPPORT_EMAIL = process.env.SUPPORT_EMAIL;

export const GOOGLE_PAYMENT_PLATFORM = 'google_play';

export const APPLE_PAYMENT_PLATFORM = 'app_store';

export const STRIPE_PAYMENT_PLATFORM = 'stripe';

export const PAID_PURCHASE_STATUS = 'purchased';

export const EXPIRED_PURCHASE_STATUS = 'expired';

export const ACTIVE_PURCHASE_STATUS = 'active';

export const BILLING_RETRY_PURCHASE_STATUS = 'in_billing_retry';

export const UNKNOWN_PURCHASE_STATUS = 'unknown';

export const INCOMPLETE_PURCHASE_STATUS = 'incomplete';

export const CANCELLED_PURCHASE_STATUS = 'canceled';

export const GOOGLE_PAY_PAYMENT_RECEIVED = 1;

export const GOOGLE_PAY_FREE_TRIAL = 2;

export const SUBSCRIPTION_PRODUCTS = {
    pelvic_floor_pro_weekly_subscription: 'Pelvic Floor Pro Weekly Subscription',
    pelvic_floor_pro_yearly_subscription: 'Pelvic Floor Pro Yearly Premium',
    pelvic_floor_pro_monthly_subscription: 'Pelvic Floor Pro Monthly Subscription',
};

export const EMAIL_ASSETS_URL = `${process.env.APP_URL}/api/email-assets`;

export const PAGES_TO_TRACK = {
    WELCOME: 'welcomeScreen',
    LOGIN: 'loginScreen',
    SIGNUP: 'signupScreen',
    QUESTIONNAIRE: 'questionnaireScreen',
    PAYWALL: 'paywallScreen',
    HOME: 'homepageScreen',
};

export const CONVERSION_API_EVENTS = {
    CONTENT_VIEW: 'PageView',
    INITIAL_PURCHASE: 'Purchase',
    RENEWAL: 'RenewSubscription',
    EXPIRATION: 'ExpireSubscription',
    SIGNUP: 'CompleteRegistration',
    CONTACT: 'Contact',
    FEEDBACK: 'Feedback',
    TRIAL: 'TrialStart',
};

export const CONTENT_CATEGORIES_TYPE = {
    EDUCATION: 'educations',
    PF_PLAN: 'pf_plans',
};

export const CONTENT_PHOTO_HEIGHT = 1024;

export const CONTENT_PHOTO_WIDTH = 1024;

export const FIRESTORE_COLLECTIONS = {
    ROOMS: 'rooms',
    USERS: 'users',
    MESSAGES: 'messages',
    ROOMS_AI: 'rooms-ai',
    ROOMS_AI_MESSAGES: 'messages',
};

export const FIRESTORE_ROOM_MESSAGES = {
    WELCOME: "Hi there! If you ever need help or have a question, just send us a message — we're here for you!",
    GROUP_INITIAL_MESSAGE: `"{groupName}" is live! Use this chat to get support, ask questions, or keep everyone updated`,
};

export const AI_CHAT = {
    COACH_NAME: 'Amy',
    WELCOME_COACH: 'Hey, I’m Amy 😊. What’s on your mind today?',
};

export const AI_ROLES = {
    USER: 'user',
    DEVELOPER: 'developer',
    SYSTEM: 'system',
    ASSISTANT: 'assistant',
    TOOL: 'tool',
};

export const AI_CHAT_FREE_LIMIT = 20;

export const S3_PUBLIC_PATHS = ['user-photo'];

export const UPCOMING_STATUS_ID = 6;

export const INCOMPLETE_STATUS_ID = 7;

export const COMPLETE_STATUS_ID = 8;

export const CANCELED_STATUS_ID = 9;

export const MEETING_AUDIO_PATH = `${process.env.APP_ENV}/meeting-audio`;

export const USER_EXPORT_PATH = `${process.env.APP_ENV}/user-exports`;

export const INVITE_CREDIT_TYPE = {
    DISCOVERY_CALL: 'discovery_call',
    DISCOUNT: 'discount',
};

export const VISIT_PRODUCT_SETTING_KEY = 'visit_product_id';

export const VISIT_DISCOUNT_SETTING_KEY = 'discount_coupon_id';

export const PROVIDER_SETTINGS_METADATA_KEY = 'provider_settings';

export const PROVIDER_SETTINGS_DEFAULTS = Object.freeze({
    in_person_visit: false,
});

export const ROLES = {
    ADMIN: 1,
    USER: 2,
    PROVIDER: 3,
};

// Platform's percentage cut of each visit payment; the provider receives the remainder via Stripe Connect.
export const PLATFORM_FEE_PERCENT = 30;

export const INVITE_VISIT_DISCOUNT = 50;

export const SENDGRID_LIST_PELVIC_FLOOR_PRO_USERS = 'Pelvic Floor Pro Users';

export const SENDGRID_LIST_PAYWALL_NO_TRIAL_START = 'Paywall - No Trial Start';

export const SENDGRID_LIST_PFP_PAYING_USER = 'PFP Paying User';
