import { rateLimit } from 'express-rate-limit';

const LOGIN_RATE_LIMIT_WINDOW_MS = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const LOGIN_RATE_LIMIT_MAX = Number(process.env.LOGIN_RATE_LIMIT_MAX) || 5;

export default rateLimit({
    windowMs: LOGIN_RATE_LIMIT_WINDOW_MS,
    limit: LOGIN_RATE_LIMIT_MAX,
    handler: (req, res, next, options) => {
        return res.status(429).json({ error: [{ msg: 'Too many login attempts. Please try again later.' }] });
    },
    standardHeaders: true,
    legacyHeaders: false,
});
