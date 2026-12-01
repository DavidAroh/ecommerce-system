export function health(config) {
  return (req, res) =>
    res.json({
      data: {
        status: "ok",
        service: "rsu-academic-marketplace",
        api_version: "1",
        database_configured: Boolean(config.DATABASE_URL),
        supabase_configured: Boolean(
          config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY,
        ),
        database_verified: false,
      },
    });
}
