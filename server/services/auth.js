import { HttpError } from "../utils/http-error.js";

function providerError(error) {
  if (!error) return;
  if (error.status === 429)
    throw new HttpError(
      429,
      "AUTH_RATE_LIMITED",
      "Please wait before trying again.",
    );
  if (error.status >= 500 || !error.status)
    throw new HttpError(
      503,
      "AUTH_UNAVAILABLE",
      "Authentication is temporarily unavailable.",
    );
  throw new HttpError(
    400,
    "AUTH_FAILED",
    "Authentication could not be completed. Check the credentials or verification link.",
  );
}
export function authHandlers(services, config) {
  async function session(data) {
    if (!data?.session || !data?.user?.id)
      throw new HttpError(
        401,
        "AUTH_FAILED",
        "A valid authenticated session is required.",
      );
    if (!data.user.email_confirmed_at)
      throw new HttpError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Verify your email before signing in.",
      );
    if (await services.isRevoked(data.session.access_token))
      throw new HttpError(
        401,
        "INVALID_TOKEN",
        "This session has been signed out.",
      );
    const user = await services.profile(data.user.id);
    return {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
      user: { ...user, email: data.user.email },
    };
  }
  const redirect = (path) => new URL(path, config.FRONTEND_ORIGIN).href;
  return {
    register: async (req, res) => {
      const { email, password, full_name, phone, account_type } =
        req.validated.body;
      const { data, error } = await services.auth().auth.signUp({
        email,
        password,
        options: {
          data: { full_name, phone, requested_account_type: account_type },
          emailRedirectTo: redirect("/login.html"),
        },
      });
      providerError(error);
      // Never promote requested roles or expose obfuscated identities for existing addresses.
      if (data?.session)
        return res.status(201).json({ data: await session(data) });
      res.status(202).json({
        data: {
          verification_required: true,
          message: "If eligible, check your email to continue registration.",
        },
      });
    },
    login: async (req, res) => {
      const { data, error } = await services
        .auth()
        .auth.signInWithPassword(req.validated.body);
      if (error) {
        if (error.status === 400 || error.status === 401)
          throw new HttpError(
            401,
            "INVALID_CREDENTIALS",
            "Email or password is incorrect, or email verification is required.",
          );
        providerError(error);
      }
      res.json({ data: await session(data) });
    },
    refresh: async (req, res) => {
      const { data, error } = await services
        .auth()
        .auth.refreshSession(req.validated.body);
      providerError(error);
      res.json({ data: await session(data) });
    },
    recover: async (req, res) => {
      const { error } = await services
        .auth()
        .auth.resetPasswordForEmail(req.validated.body.email, {
          redirectTo: redirect("/forgot-password.html"),
        });
      providerError(error);
      res.status(202).json({
        data: {
          message:
            "If eligible, password recovery instructions will be sent to that email.",
        },
      });
    },
    verify: async (req, res) => {
      const { data, error } = await services
        .auth()
        .auth.verifyOtp(req.validated.body);
      providerError(error);
      res.json({ data: await session(data) });
    },
    password: async (req, res) => {
      const client = services.auth();
      const { data, error } = await client.auth.setSession({
        access_token: req.token,
        refresh_token: req.validated.body.refresh_token,
      });
      providerError(error);
      if (data?.user?.id !== req.user.id)
        throw new HttpError(
          401,
          "INVALID_TOKEN",
          "The session does not match this account.",
        );
      const result = await client.auth.updateUser({
        password: req.validated.body.password,
      });
      providerError(result.error);
      await services.revoke(req.token, req.user.id);
      res.json({ data: { updated: true } });
    },
    logout: async (req, res) => {
      await services.revoke(req.token, req.user.id);
      const { error } = await services
        .admin()
        .auth.admin.signOut(req.token, "local");
      providerError(error);
      res.status(204).end();
    },
  };
}
