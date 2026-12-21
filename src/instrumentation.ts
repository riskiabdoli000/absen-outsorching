export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startPushReminderScheduler } = await import(
      "@/lib/push-reminder"
    );
    startPushReminderScheduler();
  }
}
