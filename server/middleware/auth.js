import { HttpError } from "../utils/http-error.js";

export function authenticate(services) {
  return async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") || "");
    if (!match || match[1].length > 8192)
      throw new HttpError(
        401,
        "AUTH_REQUIRED",
        "Sign in with a valid access token.",
      );
    let result;
    try {
      result = await services.admin().auth.getUser(match[1]);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(
        503,
        "AUTH_UNAVAILABLE",
        "Authentication is temporarily unavailable.",
      );
    }
    const { data, error } = result;
    if (error) {
      if (error.status === 429)
        throw new HttpError(
          429,
          "AUTH_RATE_LIMITED",
          "Please wait before trying again.",
        );
      if (!error.status || error.status >= 500)
        throw new HttpError(
          503,
          "AUTH_UNAVAILABLE",
          "Authentication is temporarily unavailable.",
        );
      throw new HttpError(
        401,
        "INVALID_TOKEN",
        "Your session is invalid or expired.",
      );
    }
    if (!data?.user?.id)
      throw new HttpError(
        401,
        "INVALID_TOKEN",
        "Your session is invalid or expired.",
      );
    if (!data.user.email_confirmed_at)
      throw new HttpError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Verify your email before using this account.",
      );
    if (await services.isRevoked(match[1]))
      throw new HttpError(
        401,
        "INVALID_TOKEN",
        "This session has been signed out.",
      );
    req.user = await services.profile(data.user.id);
    req.token = match[1];
    req.authUser = data.user;
    next();
  };
}
export function allowRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role))
      throw new HttpError(
        403,
        "FORBIDDEN",
        "This account does not have access to this workspace.",
      );
    next();
  };
}
export function approvedSeller(services) {
  return async (req, res, next) => {
    if (req.user.role !== "seller")
      throw new HttpError(
        403,
        "SELLER_ACCESS_REQUIRED",
        "Approved seller access is required.",
      );
    await services.requireSeller(req.user.id);
    next();
  };
}
