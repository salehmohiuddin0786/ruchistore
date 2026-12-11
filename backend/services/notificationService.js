const { Notification } = require("../models");

const notifyUser = async ({
  userId,
  title,
  message,
  type = "SYSTEM",
  referenceId = null,
}) => {
  if (!userId || !title || !message) return null;
  try {
    return await Notification.create({
      user_id: userId,
      title,
      message,
      type,
      reference_id: referenceId,
      is_read: false,
    });
  } catch (err) {
    console.error("Notification write error:", err.message);
    return null;
  }
};

module.exports = { notifyUser };
