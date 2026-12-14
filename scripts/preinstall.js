const ua = process.env.npm_config_user_agent || "";
if (ua && !ua.includes("pnpm")) {
  console.warn("Note: this repository uses pnpm.");
}
