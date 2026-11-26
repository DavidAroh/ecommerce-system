export function health(config) {
  return (req, res) =>
    res.json({
      data: {
        status: "ok",
        milestone: 1,
        supabase_configured: Boolean(
          config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY,
        ),
        database_verified: false,
      },
    });
}
