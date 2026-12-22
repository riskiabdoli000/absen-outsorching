export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.DISABLE_IN_APP_PUSH_SCHEDULER !== "true"
  ) {
    const { startPushReminderScheduler } = await import(
      "@/lib/push-reminder"
    );
    startPushReminderScheduler();
  }
}
