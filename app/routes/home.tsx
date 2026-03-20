import type { Route } from "./+types/home";
import { UserForm, } from "../components/UserForm";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Vehicle Reservation" },
    { name: "description", content: "Vehicle reservation" },
  ];
}

export default function Home() {
  return <UserForm />;
}
