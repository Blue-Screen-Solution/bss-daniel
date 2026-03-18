import type { Route } from "./+types/prayer-feedback";
import { PrayerFeedbackForm } from "../components/PrayerFeedbackForm";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Prayer Requests & Thankfulness - Daniel Prayer" },
    { name: "description", content: "Submit prayer requests and share what you're thankful for" },
  ];
}

export default function PrayerFeedback() {
  return <PrayerFeedbackForm />;
}
