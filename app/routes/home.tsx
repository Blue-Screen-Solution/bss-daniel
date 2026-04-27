import type { Route } from "./+types/home";
import { UserForm } from "../components/UserForm";

/** Sets the HTML document title and meta description for the home (registration) page. */
export function meta({}: Route.MetaArgs) {
  return [
    { title: "Vehicle Reservation" },
    { name: "description", content: "Vehicle reservation" },
  ];
}

/** Home route: vehicle reservation / parent registration form. */
export default function Home() {
  return <UserForm />;
}
