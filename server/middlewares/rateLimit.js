const buckets = new Map();

// Per-process limiter for the current single-instance deployment. Use a shared
// store (for example Redis) if the service is scaled to multiple instances.
const rateLimit = ({ windowMs = 15 * 60 * 1000, max = 10 } = {}) => (req, res, next) => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || now - entry.startedAt >= windowMs) {
        entry = { startedAt: now, count: 0 };
        buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
        res.set("Retry-After", String(Math.ceil((windowMs - (now - entry.startedAt)) / 1000)));
        return res.status(429).json({ success: false, message: "Too many attempts. Please try again later." });
    }
    next();
};

export default rateLimit;
