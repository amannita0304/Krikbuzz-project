
const messageTracker = new Map();

const chatRateLimiter = (req, res, next) => {
    const userId = req.user._id.toString();
    const now = Date.now();

    const windowMs = 10 * 1000;
    const maxMessages = 5;

    let userMessages = messageTracker.get(userId) || [];

    // Keep only messages from the last 10 seconds
    userMessages = userMessages.filter(
        (timestamp) => now - timestamp < windowMs
    );

    if (userMessages.length >= maxMessages) {
        return res.status(429).json({
            success: false,
            message: "Too many messages. Please wait 10 seconds."
        });
    }

    userMessages.push(now);

    messageTracker.set(userId, userMessages);

    next();
};

export default chatRateLimiter;
