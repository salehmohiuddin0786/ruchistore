const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");
const { User, Cart, DeliveryPartner, Shop } = require("../models");
const { AppError, asyncHandler } = require("../middleware/error.middleware");
const { sendOtp, verifyOtp } = require("../services/smsService");

const generateTokens = (user, options = {}) => {
  const secret = process.env.JWT_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
  if (!secret || !refreshSecret) {
    throw new AppError("JWT configuration is missing", 500, "AUTH_CONFIG_ERROR");
  }

  const token = jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      phone: user.phone,
      isDemo: Boolean(options.isDemo),
    },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || "30m" }
  );

  const refreshToken = jwt.sign(
    { id: user.id },
    refreshSecret,
    { expiresIn: "7d" }
  );

  return { token, refreshToken };
};

const setTokenCookie = (res, token) => {
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

// Send OTP
const requestOtp = asyncHandler(async (req, res) => {
  const { phone } = req.body;
  if (!phone) {
    throw new AppError("Mobile phone number is required", 400, "MISSING_PHONE");
  }

  const result = await sendOtp(phone);
  res.json({
    success: true,
    message: "Verification code sent successfully",
    meta: { phone },
  });
});

// Verify OTP & Login / Register
const verifyOtpAndLogin = asyncHandler(async (req, res) => {
  const { phone, otp, name } = req.body;
  if (!phone || !otp) {
    throw new AppError("Phone and OTP are required", 400, "MISSING_FIELDS");
  }

  await verifyOtp(phone, otp);

  let [user, created] = await User.findOrCreate({
    where: { phone },
    defaults: {
      phone,
      name: name || `Customer ${phone.slice(-4)}`,
      role: "CUSTOMER",
      is_verified: true,
    },
  });

  if (user.is_blocked) {
    throw new AppError("Your account has been suspended.", 403, "ACCOUNT_BLOCKED");
  }

  if (created) {
    // Initialize customer cart
    await Cart.findOrCreate({ where: { user_id: user.id } });
  }

  const { token, refreshToken } = generateTokens(user);
  setTokenCookie(res, token);

  res.json({
    success: true,
    message: created ? "Account created successfully" : "Logged in successfully",
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        profile_image: user.profile_image,
      },
      token,
      refreshToken,
    },
  });
});

// Email / Password / Username Login (supports admin@store, admin@store.com, or phone number)
const loginWithPassword = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    throw new AppError("Email or username and password are required", 400, "MISSING_CREDENTIALS");
  }

  const rawInput = String(email).trim().toLowerCase();
  const searchVariants = [rawInput];

  // Demo role alias mappings
  if (rawInput === "admin@store" || rawInput === "admin@store.com" || rawInput === "admin") {
    searchVariants.push("admin@store", "admin@ruchistore.com", "admin@store.com");
  } else if (rawInput === "owner@store" || rawInput === "owner@store.com" || rawInput === "owner") {
    searchVariants.push("owner@store", "owner.ruchimart@ruchistore.com", "owner@ruchistore.com");
  } else if (rawInput === "delivery@store" || rawInput === "delivery@store.com" || rawInput === "delivery") {
    searchVariants.push("delivery@store", "delivery1@ruchistore.com", "delivery@ruchistore.com");
  } else if (rawInput === "customer@store" || rawInput === "customer@store.com" || rawInput === "customer") {
    searchVariants.push("customer@store", "customer@ruchistore.com");
  }

  if (!rawInput.includes(".")) {
    searchVariants.push(`${rawInput}.com`);
  } else if (rawInput.endsWith(".com")) {
    searchVariants.push(rawInput.replace(/\.com$/, ""));
  }

  const user = await User.findOne({
    where: {
      [Op.or]: [
        { email: { [Op.in]: searchVariants } },
        { phone: rawInput },
      ],
    },
  });

  if (!user || !user.password) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  if (user.is_blocked) {
    throw new AppError("Your account has been suspended.", 403, "ACCOUNT_BLOCKED");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  let shopStatus = null;
  if (user.role === "SHOP_OWNER") {
    const s = await Shop.findOne({ where: { owner_id: user.id } });
    shopStatus = s?.status || "PENDING";
  }

  let deliveryStatus = null;
  if (user.role === "DELIVERY_PARTNER") {
    const dp = await DeliveryPartner.findOne({ where: { user_id: user.id } });
    deliveryStatus = dp?.status || (dp?.is_approved ? "APPROVED" : "PENDING");
  }

  const { token, refreshToken } = generateTokens(user);
  setTokenCookie(res, token);

  res.json({
    success: true,
    message: "Logged in successfully",
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        profile_image: user.profile_image,
        shopStatus,
        deliveryStatus,
      },
      token,
      refreshToken,
    },
  });
});

// Register
const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, role = "CUSTOMER" } = req.body;

  if (!name || !phone) {
    throw new AppError("Name and phone number are required", 400, "MISSING_FIELDS");
  }

  // Check phone uniqueness
  const existingPhone = await User.findOne({ where: { phone } });
  if (existingPhone) {
    throw new AppError("An account with this phone number already exists", 400, "PHONE_EXISTS");
  }

  if (email) {
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      throw new AppError("An account with this email already exists", 400, "EMAIL_EXISTS");
    }
  }

  let hashedPassword = null;
  if (password) {
    const salt = await bcrypt.genSalt(10);
    hashedPassword = await bcrypt.hash(password, salt);
  }

  // Public /register only creates CUSTOMER accounts; partners must use /register-shop or /register-delivery
  const assignedRole = "CUSTOMER";

  const user = await User.create({
    name,
    email: email || null,
    phone,
    password: hashedPassword,
    role: assignedRole,
    is_verified: true,
  });

  if (assignedRole === "CUSTOMER") {
    await Cart.findOrCreate({ where: { user_id: user.id } });
  }

  const { token, refreshToken } = generateTokens(user);
  setTokenCookie(res, token);

  res.status(201).json({
    success: true,
    message: "Registration successful",
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
      },
      token,
      refreshToken,
    },
  });
});

// Get Current User Profile
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findByPk(req.user.id, {
    attributes: { exclude: ["password"] },
    include: [
      { model: Shop, as: "ownedShops" },
      { model: DeliveryPartner, as: "deliveryProfile" },
    ],
  });

  res.json({
    success: true,
    data: { user },
  });
});

// Google OAuth Login
const loginWithGoogle = asyncHandler(async (req, res) => {
  const { idToken, email, name, photoURL, phone, uid } = req.body;

  if (!email) {
    throw new AppError("Email is required for Google Sign-In", 400, "MISSING_EMAIL");
  }

  const emailLower = email.toLowerCase().trim();

  // Find user by email or by phone if provided
  let user = await User.findOne({ where: { email: emailLower } });

  if (!user && phone) {
    user = await User.findOne({ where: { phone } });
    if (user && !user.email) {
      user.email = emailLower;
      await user.save();
    }
  }

  let isNewUser = false;
  if (!user) {
    user = await User.create({
      email: emailLower,
      name: name || emailLower.split("@")[0],
      phone: phone || null,
      role: "CUSTOMER",
      is_verified: true,
      profile_image: photoURL || null,
    });
    isNewUser = true;

    // Initialize shopping cart for new customer
    await Cart.findOrCreate({ where: { user_id: user.id } });
  } else {
    // Clean up any legacy placeholder phone
    if (user.phone && user.phone.startsWith("g_")) {
      user.phone = null;
      await user.save();
    }
    // Update profile image if missing
    if (photoURL && !user.profile_image) {
      user.profile_image = photoURL;
      await user.save();
    }
  }

  if (user.is_blocked) {
    throw new AppError("Your account has been suspended.", 403, "ACCOUNT_BLOCKED");
  }

  const needsPhone = !user.phone || user.phone.startsWith("g_");
  const { token, refreshToken } = generateTokens(user);
  setTokenCookie(res, token);

  res.json({
    success: true,
    message: isNewUser ? "Account created and logged in with Google" : "Logged in with Google successfully",
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone || "",
        email: user.email,
        role: user.role,
        profile_image: user.profile_image,
      },
      token,
      refreshToken,
      needsPhone,
    },
  });
});

// Facebook OAuth Login
const loginWithFacebook = asyncHandler(async (req, res) => {
  const { accessToken, userID, email, name, photoURL, phone } = req.body;

  let userEmail = email ? email.toLowerCase().trim() : null;
  if (!userEmail && userID) {
    userEmail = `fb_${userID}@facebook.com`;
  }

  if (!userEmail && !phone) {
    throw new AppError("Email or Facebook User ID is required for Facebook Sign-In", 400, "MISSING_IDENTIFIER");
  }

  // Find user by email or by phone if provided
  let user = null;
  if (userEmail) {
    user = await User.findOne({ where: { email: userEmail } });
  }

  if (!user && phone) {
    user = await User.findOne({ where: { phone } });
    if (user && !user.email && userEmail) {
      user.email = userEmail;
      await user.save();
    }
  }

  let isNewUser = false;
  if (!user) {
    user = await User.create({
      email: userEmail,
      name: name || (userEmail ? userEmail.split("@")[0] : "Facebook User"),
      phone: phone || null,
      role: "CUSTOMER",
      is_verified: true,
      profile_image: photoURL || null,
    });
    isNewUser = true;

    // Initialize shopping cart for new customer
    await Cart.findOrCreate({ where: { user_id: user.id } });
  } else {
    // Update profile image if user doesn't have one
    if (photoURL && !user.profile_image) {
      user.profile_image = photoURL;
      await user.save();
    }
    // Update name if default or missing
    if (name && (!user.name || user.name.startsWith("User_") || user.name === user.email)) {
      user.name = name;
      await user.save();
    }
  }

  if (user.is_blocked) {
    throw new AppError("Your account has been suspended.", 403, "ACCOUNT_BLOCKED");
  }

  const needsPhone = !user.phone || user.phone.startsWith("g_") || user.phone.startsWith("fb_");
  const { token, refreshToken } = generateTokens(user);
  setTokenCookie(res, token);

  res.json({
    success: true,
    message: isNewUser ? "Account created and logged in with Facebook" : "Logged in with Facebook successfully",
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone || "",
        email: user.email,
        role: user.role,
        profile_image: user.profile_image,
      },
      token,
      refreshToken,
      needsPhone,
    },
  });
});

// Logout
const logout = asyncHandler(async (req, res) => {
  res.clearCookie("token");
  res.json({
    success: true,
    message: "Logged out successfully",
  });
});

// Register as Shop Owner (Pending Admin Approval)
const registerShop = asyncHandler(async (req, res) => {
  const {
    ownerName,
    email,
    phone,
    password,
    shopName,
    shopAddress,
    city = "Hyderabad",
    pincode = "500081",
  } = req.body;

  if (!ownerName || !phone || !password || !shopName) {
    throw new AppError("Owner name, phone, password and shop name are required", 400, "MISSING_FIELDS");
  }

  const cleanPhone = String(phone).replace(/\D/g, "");
  const existingPhone = await User.findOne({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("Phone number is already registered", 400, "PHONE_EXISTS");
  }

  if (email) {
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      throw new AppError("Email is already registered", 400, "EMAIL_EXISTS");
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({
    name: ownerName,
    email: email || null,
    phone: cleanPhone,
    password: hashedPassword,
    role: "SHOP_OWNER",
    is_verified: true,
  });

  const baseSlug = shopName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  let slug = baseSlug;
  let counter = 1;
  while (await Shop.findOne({ where: { slug } })) {
    slug = `${baseSlug}-${counter++}`;
  }

  const shop = await Shop.create({
    owner_id: user.id,
    name: shopName,
    slug,
    phone: cleanPhone,
    email: email || null,
    address: shopAddress || "Hyderabad, Telangana",
    city,
    pincode,
    status: "PENDING",
    is_open: false,
  });

  const { token, refreshToken } = generateTokens(user);
  setTokenCookie(res, token);

  res.status(201).json({
    success: true,
    message: "Shop registration submitted successfully. Your account is awaiting admin approval.",
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        shopStatus: "PENDING",
      },
      shop,
      token,
      refreshToken,
    },
  });
});

// Register as Delivery Partner (Pending Admin Approval)
const registerDelivery = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    phone,
    password,
    vehicleType = "BIKE",
    vehicleNumber,
    licenseNumber,
  } = req.body;

  if (!name || !phone || !password) {
    throw new AppError("Name, phone and password are required", 400, "MISSING_FIELDS");
  }

  const cleanPhone = String(phone).replace(/\D/g, "");
  const existingPhone = await User.findOne({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("Phone number is already registered", 400, "PHONE_EXISTS");
  }

  if (email) {
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      throw new AppError("Email is already registered", 400, "EMAIL_EXISTS");
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: email || null,
    phone: cleanPhone,
    password: hashedPassword,
    role: "DELIVERY_PARTNER",
    is_verified: true,
  });

  const partner = await DeliveryPartner.create({
    user_id: user.id,
    vehicle_type: vehicleType,
    vehicle_number: vehicleNumber || "TS-09-XX-0000",
    license_number: licenseNumber || "DL-RUCHI-0000",
    status: "PENDING",
    is_approved: false,
    is_online: false,
  });

  const { token, refreshToken } = generateTokens(user);
  setTokenCookie(res, token);

  res.status(201).json({
    success: true,
    message: "Delivery partner registration submitted successfully. Your account is awaiting admin approval.",
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        deliveryStatus: "PENDING",
      },
      partner,
      token,
      refreshToken,
    },
  });
});

const DEMO_ROLE_CONFIG = {
  ADMIN: {
    role: "ADMIN",
    label: "Super Admin",
    description: "Platform analytics, users, shops, B2B & P&L",
    email: "demo.admin@ruchistore.local",
    phone: "9000000001",
    name: "Demo Super Admin",
    redirectPath: "/admin/dashboard",
  },
  SHOP_OWNER: {
    role: "SHOP_OWNER",
    label: "Shop Owner",
    description: "Storefront B2C orders, dual inventory & B2B wholesale",
    email: "demo.owner@ruchistore.local",
    phone: "9000000002",
    name: "Demo Shop Owner",
    redirectPath: "/shop-owner/dashboard",
  },
  CUSTOMER: {
    role: "CUSTOMER",
    label: "Customer",
    description: "Retail browsing, cart, COD checkout & live tracking",
    email: "demo.customer@ruchistore.local",
    phone: "9000000003",
    name: "Demo Customer",
    redirectPath: "/",
  },
  DELIVERY_PARTNER: {
    role: "DELIVERY_PARTNER",
    label: "Delivery Partner",
    description: "B2C delivery assignments, pickup & OTP completion",
    email: "demo.delivery@ruchistore.local",
    phone: "9000000004",
    name: "Demo Delivery Partner",
    redirectPath: "/delivery/dashboard",
  },
  WAREHOUSE_STAFF: {
    role: "WAREHOUSE_STAFF",
    label: "Warehouse Staff",
    description: "Goods receiving, picking, packing & adjustment requests",
    email: "demo.warehouse@ruchistore.local",
    phone: "9000000005",
    name: "Demo Warehouse Staff",
    redirectPath: "/warehouse/dashboard",
  },
  WAREHOUSE_MANAGER: {
    role: "WAREHOUSE_MANAGER",
    label: "Warehouse Manager",
    description: "Approve stock adjustments, assign tasks, manage locations & reports",
    email: "demo.whmanager@ruchistore.local",
    phone: "9000000007",
    name: "Demo Warehouse Manager",
    redirectPath: "/warehouse/dashboard",
  },
  FINANCE_ADMIN: {
    role: "FINANCE_ADMIN",
    label: "Finance / Operations",
    description: "B2B/B2C P&L, settlements, credit accounts & invoices",
    email: "demo.finance@ruchistore.local",
    phone: "9000000006",
    name: "Demo Finance Lead",
    redirectPath: "/finance/dashboard",
  },
};

const isDemoModeEnabled = () =>
  process.env.NODE_ENV !== "production" || process.env.ENABLE_DEMO_LOGIN === "true";

// Discover supported demo roles
const getDemoRoles = asyncHandler(async (req, res) => {
  if (!isDemoModeEnabled()) {
    return res.json({ success: true, data: { enabled: false, roles: [] } });
  }
  const roles = Object.values(DEMO_ROLE_CONFIG).map(({ role, label, description, redirectPath }) => ({
    role,
    label,
    description,
    redirectPath,
  }));
  res.json({ success: true, data: { enabled: true, roles } });
});

// One-click authenticated demo login for supported portals
const demoLogin = asyncHandler(async (req, res) => {
  if (!isDemoModeEnabled()) {
    throw new AppError("Demo login is disabled in this environment", 403, "DEMO_DISABLED");
  }

  const requestedRole = String(req.body?.role || "").toUpperCase();
  const cfg = DEMO_ROLE_CONFIG[requestedRole];
  if (!cfg) {
    throw new AppError("Unsupported demo role requested", 400, "INVALID_DEMO_ROLE");
  }

  let user = await User.findOne({
    where: {
      [Op.or]: [{ email: cfg.email }, { phone: cfg.phone }],
    },
  });

  if (!user) {
    const randomPass = await bcrypt.hash(`Demo#${Date.now()}#${Math.random()}`, 10);
    user = await User.create({
      name: cfg.name,
      email: cfg.email,
      phone: cfg.phone,
      password: randomPass,
      role: cfg.role,
      is_verified: true,
      is_blocked: false,
    });
  } else if (user.role !== cfg.role) {
    await user.update({ role: cfg.role });
  }

  if (cfg.role === "CUSTOMER") {
    await Cart.findOrCreate({ where: { user_id: user.id } });
  } else if (cfg.role === "SHOP_OWNER") {
    await Shop.findOrCreate({
      where: { owner_id: user.id },
      defaults: {
        name: "Demo Fresh Mart",
        slug: "demo-fresh-mart",
        phone: cfg.phone,
        email: cfg.email,
        address: "Plot 42, Jubilee Hills Road",
        city: "Hyderabad",
        state: "Telangana",
        pincode: "500033",
        status: "APPROVED",
        is_open: true,
      },
    });
  } else if (cfg.role === "DELIVERY_PARTNER") {
    await DeliveryPartner.findOrCreate({
      where: { user_id: user.id },
      defaults: {
        vehicle_type: "BIKE",
        vehicle_number: "TS09DEMO01",
        status: "APPROVED",
        is_online: true,
      },
    });
  }

  const { token, refreshToken } = generateTokens(user, { isDemo: true });
  setTokenCookie(res, token);

  res.json({
    success: true,
    message: `Signed in as ${cfg.label} (Demo Mode)`,
    data: {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        is_demo: true,
      },
      token,
      refreshToken,
      redirectPath: cfg.redirectPath,
    },
  });
});

module.exports = {
  requestOtp,
  verifyOtpAndLogin,
  loginWithPassword,
  loginWithGoogle,
  loginWithFacebook,
  register,
  registerShop,
  registerDelivery,
  getMe,
  logout,
  getDemoRoles,
  demoLogin,
};
