const jwt = require("jsonwebtoken");
const { User, Shop, DeliveryPartner } = require("../models");
const { AppError } = require("./error.middleware");

const protect = async (req, res, next) => {
  try {
    let token = null;

    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return next(new AppError("Authentication required. Please log in.", 401, "UNAUTHORIZED"));
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new AppError("Server authentication configuration error.", 500, "AUTH_CONFIG_ERROR"));
    }
    const decoded = jwt.verify(token, secret);

    const user = await User.findByPk(decoded.id);
    if (!user) {
      return next(new AppError("The user belonging to this token no longer exists.", 401, "USER_NOT_FOUND"));
    }

    if (user.is_blocked) {
      return next(new AppError("Your account has been suspended. Please contact support.", 403, "ACCOUNT_BLOCKED"));
    }

    req.user = user;
    req.isDemo = Boolean(decoded.isDemo);

    if (req.isDemo && req.method === "DELETE") {
      return next(new AppError("Demo accounts are restricted from deleting records.", 403, "DEMO_DELETE_FORBIDDEN"));
    }

    next();
  } catch (error) {
    next(error);
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    let token = null;
    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (token && process.env.JWT_SECRET) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(decoded.id);
      if (user && !user.is_blocked) {
        req.user = user;
      }
    }
    next();
  } catch (err) {
    next();
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new AppError(
          `Forbidden: Role '${req.user ? req.user.role : "GUEST"}' is not authorized to access this resource`,
          403,
          "FORBIDDEN"
        )
      );
    }
    next();
  };
};

module.exports = {
  protect,
  optionalAuth,
  authorize,
};
